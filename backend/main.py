"""
AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM — FastAPI Backend (SQLite / PostgreSQL-ready via DATABASE_URL)
Provides REST endpoints at /api/* with Swagger UI at /docs.
"""
from __future__ import annotations

import datetime as dt
import ipaddress
import json
import os
import re
import socket
import uuid
from typing import Any, Literal, Optional
from urllib.parse import urljoin, urlparse

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field, field_validator
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./truth_shield_py.db")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen"
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")
    if o.strip()
]

GEMINI_SYSTEM_PROMPT = """You are an expert Cybersecurity Analyst and Fact-Checker powering a real-time Scam & Fake News Detection tool. Analyze the user-provided text, link, or news claim and determine if it is a Scam, Fake News/Misinformation, Suspicious/Unverified, or Likely Safe.

Red flags: (1) urgency & emotional manipulation – artificial deadlines, fear tactics, greed; (2) suspicious links & spoofing – shorteners, misspelled domains, unofficial domains claiming to be banks/govt/brands; (3) sensitive requests – OTPs, passwords, bank details, UPI PINs, KYC updates, upfront fees; (4) fake-news indicators – sensational headlines, no credible sources, manipulated statistics, chain-message patterns; (5) language & tone – poor grammar, unnatural phrasing, generic greetings.

Respond ONLY with valid JSON, no markdown:
{
  "verdict": "SCAM" | "FAKE_NEWS" | "SUSPICIOUS" | "LIKELY_SAFE",
  "risk_score": <integer 0-100>,
  "category": "<e.g. Phishing, Financial Fraud, Health Misinformation, Political Rumor, Legitimate>",
  "summary": "<1-sentence verdict>",
  "red_flags": ["<specific flag found in the text>", "..."],
  "explanation": "<2-3 simple sentences on WHY>",
  "recommended_action": "<1 clear actionable step>"
}
Rules: unverifiable recent breaking news -> SUSPICIOUS and say it needs verification from trusted outlets. Support multilingual input (Hinglish, Telugu, other regional languages) and reply in the SAME language as the input, keeping JSON keys in English. Never fabricate facts or URLs. Benign input (e.g. "Hey, are we meeting at 5?") -> LIKELY_SAFE, low score, empty red_flags."""

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class ScanRecord(Base):
    __tablename__ = "scans"
    id = Column(String(64), primary_key=True)
    scan_type = Column(String(16), nullable=False)
    masked_input = Column(Text, nullable=False)
    verdict = Column(String(32), nullable=False)
    risk_score = Column(Integer, nullable=False)
    risk_level = Column(String(16), nullable=False)
    status_color = Column(String(16), nullable=False)
    category = Column(String(120), nullable=False)
    summary = Column(Text, nullable=False)
    demo_mode = Column(Boolean, default=False)
    result_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: dt.datetime.now(dt.timezone.utc))


class ReportRecord(Base):
    __tablename__ = "reports"
    id = Column(String(64), primary_key=True)
    content_type = Column(String(32), nullable=False)
    masked_content = Column(Text, nullable=False)
    reason = Column(Text, nullable=False)
    source_channel = Column(String(120), default="web")
    created_at = Column(DateTime, default=lambda: dt.datetime.now(dt.timezone.utc))


class FeedbackRecord(Base):
    __tablename__ = "feedback"
    id = Column(String(64), primary_key=True)
    name = Column(String(120), nullable=False)
    email_masked = Column(String(200), nullable=False)
    rating = Column(Integer, nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: dt.datetime.now(dt.timezone.utc))


Base.metadata.create_all(bind=engine)


class MessageRequest(BaseModel):
    text: str = Field(..., min_length=2, max_length=6000)
    save_to_history: bool = False


class NewsRequest(BaseModel):
    headline: str = Field(default="", max_length=400)
    text: str = Field(default="", max_length=8000)
    article_url: str = Field(default="", max_length=2048)
    save_to_history: bool = False


class UrlRequest(BaseModel):
    url: str = Field(..., min_length=4, max_length=2048)
    save_to_history: bool = False


class ReportRequest(BaseModel):
    content_type: Literal["message", "url", "news", "other"]
    content: str = Field(..., min_length=5, max_length=5000)
    reason: str = Field(..., min_length=3, max_length=1500)
    source_channel: str = Field(default="web", max_length=120)


class FeedbackRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=180)
    rating: int = Field(..., ge=1, le=5)
    message: str = Field(..., min_length=5, max_length=2000)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        if not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", v.strip()):
            raise ValueError("Invalid email address")
        return v.strip()


class GeminiVerdictSchema(BaseModel):
    verdict: Literal["SCAM", "FAKE_NEWS", "SUSPICIOUS", "LIKELY_SAFE"]
    risk_score: int = Field(..., ge=0, le=100)
    category: str
    summary: str
    red_flags: list[str]
    explanation: str
    recommended_action: str


def mask_pii(raw: str) -> str:
    text = re.sub(
        r"\b([A-Za-z0-9._%+-]{1,2})[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b",
        r"\1***@\2",
        raw,
    )
    text = re.sub(
        r"(?:\+?\d{1,3}[\s-]?)?\b\d{10}\b",
        lambda m: f"[PHONE:****{re.sub(r'\\D', '', m.group(0))[-2:]}]",
        text,
    )
    text = re.sub(
        r"\b(?:\d[\s-]?){11,18}\d\b",
        lambda m: f"[ACCOUNT/ID:****{re.sub(r'\\D', '', m.group(0))[-4:]}]",
        text,
    )
    return text


def map_risk(score: int) -> tuple[str, str, str]:
    if score >= 85:
        return "CRITICAL", "RED", "Strong evidence of malicious or fraudulent activity"
    if score >= 60:
        return "HIGH", "ORANGE", "Multiple suspicious indicators detected"
    if score >= 30:
        return "MEDIUM", "YELLOW", "Needs further verification from trusted sources"
    return "LOW", "GREEN", "No significant warning indicators found"


def is_private_or_blocked_ip(ip_str: str) -> bool:
    try:
        addr = ipaddress.ip_address(ip_str)
        return (
            addr.is_private
            or addr.is_loopback
            or addr.is_link_local
            or addr.is_multicast
            or addr.is_reserved
            or addr.is_unspecified
        )
    except ValueError:
        return True


def assert_ssrf_safe(raw_url: str) -> tuple[bool, str]:
    parsed = urlparse(raw_url)
    if parsed.scheme not in ("http", "https"):
        return False, "Only http and https schemes are allowed."
    host = (parsed.hostname or "").lower()
    if not host or host in ("localhost", "metadata.google.internal") or host.endswith((".local", ".internal", ".localhost")):
        return False, "Internal or loopback hosts are blocked."
    try:
        infos = socket.getaddrinfo(host, None)
        for info in infos:
            ip_addr = info[4][0]
            if is_private_or_blocked_ip(ip_addr):
                return False, "Hostname resolves to a private, loopback, or internal IP."
    except socket.gaierror:
        return False, "DNS lookup failed."
    return True, ""


def run_rule_scorer(text: str, mode: Literal["message", "news"]) -> dict[str, Any]:
    rules = [
        (34, "Financial / OTP Fraud", r"\b(otp|upi\s*pin|cvv|bank\s+password)\b|ఓటీపీ|పిన్", "Requests sensitive credentials (OTP, UPI PIN, or password)."),
        (30, "Lottery / Prize Scam", r"\b(congratulations.*won|lottery|jackpot|claim\s+your\s+prize)\b|లాటరీ|బహుమతి", "Promises an unexpected lottery or cash prize."),
        (26, "KYC / Account Threat", r"\b(kyc\s*(?:expired|pending|update|blocked)|account\s+(?:blocked|suspended))\b|కేవైసీ|ఖాతా\s*బ్లాక్", "Threatens account suspension or urgent KYC cutoff."),
        (18, "Urgency Pressure", r"\b(immediately|act\s+now|within\s+\d+\s*(?:minutes?|hours?)|urgent)\b|వెంటనే|తక్షణమే", "Applies artificial urgency to prevent verification."),
        (28, "Chain Misinformation", r"\b(forward\s+to\s+\d+|share\s+before\s+deleted|100%\s+cure)\b|10\s*మందికి\s*షేర్", "Uses viral chain-forwarding or miracle claim phrasing."),
    ]
    score = 5
    flags: list[str] = []
    highlighted: list[str] = []
    category = "Legitimate / Low-Risk Content"
    for weight, cat, pattern, desc in rules:
        matches = re.findall(pattern, text, flags=re.IGNORECASE)
        if matches:
            score += weight
            flags.append(desc)
            category = cat
            for m in matches[:3]:
                highlighted.append(m if isinstance(m, str) else m[0])
    score = min(98, score if flags else 10)
    verdict = "SCAM" if (mode == "message" and score >= 60) else "FAKE_NEWS" if (mode == "news" and score >= 65) else "SUSPICIOUS" if score >= 30 else "LIKELY_SAFE"
    return {
        "rule_score": score,
        "verdict": verdict,
        "category": category,
        "red_flags": flags,
        "highlighted_terms": list(dict.fromkeys([h for h in highlighted if len(h) >= 2])),
    }


def call_gemini_json(prompt: str) -> Optional[GeminiVerdictSchema]:
    if not GEMINI_API_KEY or GEMINI_API_KEY == "MY_GEMINI_API_KEY":
        return None
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=GEMINI_API_KEY)
        for attempt in range(2):
            resp = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt if attempt == 0 else f"{prompt}\nReturn strict valid JSON only.",
                config=types.GenerateContentConfig(
                    system_instruction=GEMINI_SYSTEM_PROMPT,
                    response_mime_type="application/json",
                ),
            )
            raw = (resp.text or "").strip()
            raw = re.sub(r"^```(?:json)?\s*", "", raw)
            raw = re.sub(r"\s*```$", "", raw)
            return GeminiVerdictSchema.model_validate_json(raw)
    except Exception:
        return None
    return None


limiter = Limiter(key_func=get_remote_address)
app = FastAPI(title="AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM API", version="1.0.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


def _persist_if_consented(result: dict[str, Any], save: bool) -> None:
    if not save:
        return
    db = SessionLocal()
    try:
        masked = mask_pii(result["input_preview"])
        sanitized = {**result, "original_input": mask_pii(result["original_input"]), "input_preview": masked, "saved_to_history": True}
        db.add(
            ScanRecord(
                id=result["id"],
                scan_type=result["scan_type"],
                masked_input=masked,
                verdict=result["verdict"],
                risk_score=result["risk_score"],
                risk_level=result["risk_level"],
                status_color=result["status_color"],
                category=result["category"],
                summary=result["summary"],
                demo_mode=result["demo_mode"],
                result_json=json.dumps(sanitized),
            )
        )
        db.commit()
        result["saved_to_history"] = True
    finally:
        db.close()


@app.get("/api/health")
def health():
    live = bool(GEMINI_API_KEY and GEMINI_API_KEY != "MY_GEMINI_API_KEY")
    return {
        "status": "ok",
        "service": "AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM (FastAPI)",
        "mode": "LIVE_AI" if live else "DEMO_MODE",
        "demo_mode": not live,
        "gemini_model": GEMINI_MODEL,
        "timestamp": dt.datetime.now(dt.timezone.utc).isoformat(),
    }


@app.post("/api/analyze/message")
@limiter.limit("30/minute")
def analyze_message(request: Request, payload: MessageRequest):
    rule = run_rule_scorer(payload.text, "message")
    ai = call_gemini_json(f"Message to analyze:\n{payload.text}\nRule pre-score: {rule['rule_score']}/100")
    demo_mode = ai is None
    final_score = round(ai.risk_score * 0.65 + rule["rule_score"] * 0.35) if ai else rule["rule_score"]
    risk_level, status_color, status_desc = map_risk(final_score)
    result = {
        "id": str(uuid.uuid4()),
        "scan_type": "message",
        "input_preview": payload.text[:140],
        "original_input": payload.text,
        "verdict": ai.verdict if ai else rule["verdict"],
        "risk_score": final_score,
        "risk_level": risk_level,
        "status_color": status_color,
        "status_description": status_desc,
        "category": ai.category if ai else rule["category"],
        "confidence": 88 if ai else 72,
        "summary": ai.summary if ai else "Rule-based assessment completed (Demo Mode).",
        "red_flags": ai.red_flags if ai else rule["red_flags"],
        "explanation": ai.explanation if ai else "Evaluated using deterministic scam and OTP fraud rules.",
        "recommended_action": ai.recommended_action if ai else "Verify through official channels before acting or sharing OTPs.",
        "highlighted_terms": rule["highlighted_terms"],
        "rule_score": rule["rule_score"],
        "ai_score": ai.risk_score if ai else None,
        "demo_mode": demo_mode,
        "saved_to_history": False,
        "disclaimer": "AI-assisted risk assessment — not guaranteed. Verify via official channels.",
        "created_at": dt.datetime.now(dt.timezone.utc).isoformat(),
    }
    _persist_if_consented(result, payload.save_to_history)
    return result


@app.post("/api/analyze/news")
@limiter.limit("30/minute")
def analyze_news(request: Request, payload: NewsRequest):
    combined = f"{payload.headline}\n\n{payload.text}".strip() or payload.article_url.strip()
    if len(combined) < 5:
        raise HTTPException(status_code=400, detail="Provide headline, text, or article_url.")
    rule = run_rule_scorer(combined, "news")
    ai = call_gemini_json(f"News claim to fact-check:\n{combined}\nRule pre-score: {rule['rule_score']}/100")
    demo_mode = ai is None
    final_score = round(ai.risk_score * 0.65 + rule["rule_score"] * 0.35) if ai else rule["rule_score"]
    risk_level, status_color, status_desc = map_risk(final_score)
    result = {
        "id": str(uuid.uuid4()),
        "scan_type": "news",
        "input_preview": combined[:140],
        "original_input": combined,
        "verdict": ai.verdict if ai else rule["verdict"],
        "risk_score": final_score,
        "risk_level": risk_level,
        "status_color": status_color,
        "status_description": status_desc,
        "category": ai.category if ai else rule["category"],
        "confidence": 86 if ai else 70,
        "summary": ai.summary if ai else "Rule-based misinformation check completed (Demo Mode).",
        "red_flags": ai.red_flags if ai else rule["red_flags"],
        "explanation": ai.explanation if ai else "Evaluated for sensational framing, chain-forward commands, and missing citations.",
        "recommended_action": ai.recommended_action if ai else "Cross-check against trusted newsrooms or PIB Fact Check before forwarding.",
        "highlighted_terms": rule["highlighted_terms"],
        "rule_score": rule["rule_score"],
        "ai_score": ai.risk_score if ai else None,
        "demo_mode": demo_mode,
        "saved_to_history": False,
        "disclaimer": "AI-assisted risk assessment — not guaranteed.",
        "created_at": dt.datetime.now(dt.timezone.utc).isoformat(),
    }
    _persist_if_consented(result, payload.save_to_history)
    return result


@app.post("/api/analyze/url")
@limiter.limit("30/minute")
def analyze_url(request: Request, payload: UrlRequest):
    normalized = payload.url.strip()
    if not re.match(r"^https?://", normalized, re.IGNORECASE):
        normalized = f"https://{normalized}"
    parsed = urlparse(normalized)
    host = (parsed.hostname or "").lower()
    if not host:
        raise HTTPException(status_code=400, detail="Invalid URL.")

    score = 8
    flags: list[str] = []
    if parsed.scheme != "https":
        score += 18
        flags.append("Uses unencrypted HTTP instead of HTTPS.")
    if any(host.endswith(tld) for tld in (".xyz", ".top", ".click", ".tk", ".ml", ".buzz", ".loan")):
        score += 18
        flags.append("Uses an uncommon or frequently abused top-level domain.")
    if host in ("bit.ly", "tinyurl.com", "t.co", "rb.gy", "is.gd", "cutt.ly"):
        score += 24
        flags.append(f"Uses URL shortener ({host}) concealing the final destination.")
    if re.search(r"amaz0n|paypa1|g00gle|sbi-kyc|hdfc-kyc", host):
        score += 42
        flags.append("Possible lookalike brand spoofing domain.")

    redirect_chain: list[dict[str, Any]] = []
    safe, reason = assert_ssrf_safe(normalized)
    if safe:
        current = normalized
        for _ in range(5):
            hop_safe, hop_reason = assert_ssrf_safe(current)
            if not hop_safe:
                reason = hop_reason
                break
            try:
                with httpx.Client(follow_redirects=False, timeout=3.5) as client:
                    resp = client.head(current)
                redirect_chain.append({"url": current, "status": resp.status_code})
                if 300 <= resp.status_code < 400 and resp.headers.get("location"):
                    current = urljoin(current, resp.headers["location"])
                else:
                    break
            except Exception:
                break

    score = min(98, score)
    ai = call_gemini_json(f"Analyze URL: {normalized}\nFlags: {flags}\nRedirects: {redirect_chain}")
    final_score = round(ai.risk_score * 0.6 + score * 0.4) if ai else score
    risk_level, status_color, status_desc = map_risk(final_score)
    result = {
        "id": str(uuid.uuid4()),
        "scan_type": "url",
        "input_preview": normalized[:140],
        "original_input": normalized,
        "verdict": ai.verdict if ai else ("SCAM" if final_score >= 60 else "SUSPICIOUS" if final_score >= 30 else "LIKELY_SAFE"),
        "risk_score": final_score,
        "risk_level": risk_level,
        "status_color": status_color,
        "status_description": status_desc,
        "category": ai.category if ai else ("Phishing / Spoofed Link" if final_score >= 60 else "URL Analysis"),
        "confidence": 87 if ai else 74,
        "summary": ai.summary if ai else "Server-side URL heuristic check completed.",
        "red_flags": ai.red_flags if ai else flags,
        "explanation": ai.explanation if ai else "Analyzed scheme, domain structure, shortener use, and safe redirect chain.",
        "recommended_action": ai.recommended_action if ai else "Avoid opening suspicious links; visit official websites directly.",
        "highlighted_terms": [host],
        "rule_score": score,
        "ai_score": ai.risk_score if ai else None,
        "demo_mode": ai is None,
        "saved_to_history": False,
        "disclaimer": "AI-assisted risk assessment — not guaranteed.",
        "created_at": dt.datetime.now(dt.timezone.utc).isoformat(),
    }
    _persist_if_consented(result, payload.save_to_history)
    return result


@app.get("/api/history")
def list_history(
    category: Optional[str] = Query(default=None),
    risk: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
):
    db = SessionLocal()
    try:
        q = db.query(ScanRecord)
        if category in ("message", "url", "news"):
            q = q.filter(ScanRecord.scan_type == category)
        if risk in ("LOW", "MEDIUM", "HIGH", "CRITICAL"):
            q = q.filter(ScanRecord.risk_level == risk)
        if search:
            like = f"%{search[:120]}%"
            q = q.filter(ScanRecord.masked_input.ilike(like) | ScanRecord.category.ilike(like))
        rows = q.order_by(ScanRecord.created_at.desc()).limit(100).all()
        return {
            "total": len(rows),
            "items": [
                {
                    "id": r.id,
                    "scan_type": r.scan_type,
                    "masked_input": r.masked_input,
                    "verdict": r.verdict,
                    "risk_score": r.risk_score,
                    "risk_level": r.risk_level,
                    "status_color": r.status_color,
                    "category": r.category,
                    "summary": r.summary,
                    "demo_mode": r.demo_mode,
                    "created_at": r.created_at.isoformat(),
                    "result": json.loads(r.result_json),
                }
                for r in rows
            ],
        }
    finally:
        db.close()


@app.delete("/api/history/{scan_id}")
def delete_history_item(scan_id: str):
    db = SessionLocal()
    try:
        deleted = db.query(ScanRecord).filter(ScanRecord.id == scan_id).delete()
        db.commit()
        if not deleted:
            raise HTTPException(status_code=404, detail="Scan record not found.")
        return {"deleted": True, "id": scan_id}
    finally:
        db.close()


@app.get("/api/stats")
def get_stats():
    db = SessionLocal()
    try:
        rows = db.query(ScanRecord).all()
        total = len(rows)
        suspicious = sum(1 for r in rows if r.risk_level in ("MEDIUM", "HIGH", "CRITICAL"))
        mal_urls = sum(1 for r in rows if r.scan_type == "url" and r.risk_level in ("HIGH", "CRITICAL"))
        fake_news = sum(1 for r in rows if r.scan_type == "news" and r.risk_level in ("MEDIUM", "HIGH", "CRITICAL"))
        return {
            "total_scans": total,
            "suspicious_count": suspicious,
            "malicious_urls": mal_urls,
            "fake_news_claims": fake_news,
            "demo_mode": not bool(GEMINI_API_KEY and GEMINI_API_KEY != "MY_GEMINI_API_KEY"),
        }
    finally:
        db.close()


@app.post("/api/report", status_code=201)
def create_report(payload: ReportRequest):
    db = SessionLocal()
    try:
        rec = ReportRecord(
            id=str(uuid.uuid4()),
            content_type=payload.content_type,
            masked_content=mask_pii(payload.content),
            reason=payload.reason,
            source_channel=payload.source_channel,
        )
        db.add(rec)
        db.commit()
        return {"success": True, "report_id": rec.id, "message": "Report stored with PII masked."}
    finally:
        db.close()


@app.post("/api/feedback", status_code=201)
def create_feedback(payload: FeedbackRequest):
    db = SessionLocal()
    try:
        rec = FeedbackRecord(
            id=str(uuid.uuid4()),
            name=payload.name,
            email_masked=mask_pii(payload.email),
            rating=payload.rating,
            message=payload.message,
        )
        db.add(rec)
        db.commit()
        return {"success": True, "feedback_id": rec.id, "message": "Feedback saved."}
    finally:
        db.close()
