# AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM

**Think · Verify · Stay Safe** — *Detect. Analyze. Stay Protected.*

AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM is a full-stack, responsive cybersecurity & misinformation detection web application that identifies scam messages, phishing URLs, and fake news claims, and explains its findings in plain English and Telugu.

---

## Key Capabilities

- **Three Detection Modules**:
  - **Message Scam Detector (Blue)**: Flags OTP/UPI PIN/KYC theft, lottery scams, fake jobs, authority impersonation, urgency manipulation, and Telugu/Hinglish fraud patterns — with **Web Speech API voice input** (English + Telugu).
  - **URL Safety & Phishing Checker (Green)**: Zero-click, server-side-only analysis. Never opens links in the user's browser; blocks private/loopback/metadata IPs, detects brand lookalikes (`amaz0n-verify.com`), shorteners, suspicious TLDs, raw IPs, and inspects redirect chains safely via `HEAD` requests.
  - **Fake News & Misinformation Checker (Purple)**: Evaluates clickbait framing, viral chain-forwarding, miracle cures, missing primary citations, and unverifiable breaking claims with trusted verification links (PIB Fact Check, Google Fact Check Explorer).
- **Hybrid AI + Deterministic Rules**: Runs regex/heuristic pre-scoring first and Google Gemini structured JSON reasoning second (`GEMINI_MODEL`, default `gemini-4-hydrogen`), merging both into a transparent 0–100 risk report. If `GEMINI_API_KEY` is missing, the app clearly runs in **Demo Mode** (`Demo mode – not live verification`).
- **Privacy by Default**: Scan history saving is **OFF by default**. When opted in, phone numbers, email addresses, Aadhaar/account IDs, and OTP codes are automatically masked before database storage.
- **Responsive Portrait & Landscape UI**: Fully responsive across mobile, tablet, and desktop with Dark/Light mode toggle, English/తెలుగు UI switch, Recharts analytics dashboard, animated scanning laser overlay, and one-click PDF report export.

---

## Risk Score & Status Mapping

| Score | Risk Level | Status Color | Meaning |
| :--- | :--- | :--- | :--- |
| `0 – 29` | **LOW** | **GREEN** | No significant warning indicators found |
| `30 – 59` | **MEDIUM** | **YELLOW** | Needs further verification from trusted sources |
| `60 – 84` | **HIGH** | **ORANGE** | Multiple suspicious indicators detected |
| `85 – 100` | **CRITICAL** | **RED** | Strong evidence of malicious or fraudulent activity |

> **Important Notice**: AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM provides AI-assisted risk assessments and never guarantees absolute safety or 100% falsehood.

---

## REST API Endpoints

All endpoints are served live by `server.ts` (and mirrored in the Python FastAPI backend `backend/main.py`, which provides interactive Swagger docs at `/docs`):

- `POST /api/analyze/message` — Analyze SMS/WhatsApp/email text
- `POST /api/analyze/news` — Verify headline, claim text, or optional article URL
- `POST /api/analyze/url` — Inspect a URL safely server-side (SSRF-protected)
- `GET /api/history` — Search & filter opted-in saved scans (`?category=&risk=&search=`)
- `DELETE /api/history/{id}` — Delete a single saved scan (`DELETE /api/history` clears all)
- `GET /api/stats` — Aggregate dashboard KPIs, risk distribution, and 7-day trend
- `GET /api/threat-intel` — Live or clearly labeled demo threat advisories
- `POST /api/report` — Log suspicious content (PII masked automatically)
- `POST /api/feedback` — Store user feedback in SQLite
- `GET /api/health` — Service mode (`LIVE_AI` vs `DEMO_MODE`) and integration status

---

## Setup & Run Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `.env` and add your keys (leave optional keys blank to run in Demo Mode / heuristics):

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**
```bash
cp .env.example .env
```

---

### 2. Run Full-Stack Web App (Integrated Node + Express + Vite + SQLite)

**Windows (PowerShell):**
```powershell
npm install
npm run dev
```

**macOS / Linux:**
```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

---

### 3. Run Optional Python FastAPI Backend (with Swagger `/docs`)

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn backend.main:app --reload --port 8000
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --reload --port 8000
```

Open FastAPI interactive documentation at `http://localhost:8000/docs`.

---

## Testing Instructions

**Frontend & TypeScript Checks:**
```bash
npm run lint
npm run build
```

**Python Backend Unit & Security Tests (Pytest):**
```bash
pytest backend/tests/test_engine.py -v
```

---

## Sample Test Inputs

1. **Classic Lottery OTP Scam (English)**:
   > `Congratulations! You won ₹25,00,000. Click this link immediately and provide your bank OTP to receive your prize.`
2. **Telugu Bank KYC Scam**:
   > `అత్యవసరం! మీ బ్యాంక్ ఖాతా కేవైసీ గడువు ముగిసింది. 2 గంటల్లో మీ ఖాతా బ్లాక్ అవుతుంది. వెంటనే ఈ లింక్ ఓపెన్ చేసి మీ ఓటీపీ అప్‌డేట్ చేయండి: http://sbi-kyc-update.xyz`
3. **Benign Everyday Message**:
   > `Hey, are we still meeting at 5 PM near the library coffee shop?`
4. **Lookalike / Shortened Phishing URLs**:
   > `http://amaz0n-verify-account.xyz/secure/login` or `https://bit.ly/3xDemoVerify`
5. **Fake News Chain Forward**:
   > `SHOCKING TRUTH!! WHO secretly confirmed drinking warm lemon water cures diabetes in 3 days! Forward this to 10 groups before it is deleted!`

---

## Deployment Guide

### Option A: Single-Service Full-Stack (Render / Railway / Cloud Run)
1. Push repository to GitHub.
2. Create a new Web Service pointing to the repo.
3. Build command: `npm install && npm run build`
4. Start command: `npm start`
5. Set environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-4-hydrogen`, `NODE_ENV=production`, `APP_URL`.

### Option B: Split Deploy (FastAPI on Render/Railway + React on Vercel)
- **Backend (Render/Railway)**:
  - Build: `pip install -r requirements.txt`
  - Start: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
  - Env vars: `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL` (PostgreSQL URL), `CORS_ORIGINS=https://your-vercel-app.vercel.app`.
- **Frontend (Vercel)**:
  - Framework Preset: Vite
  - Build: `npm run build` / Output: `dist`

---

## India Cybercrime Emergency Resources
- **24×7 National Cyber Crime Helpline**: Call **1930**
- **Official Reporting Portal**: [https://cybercrime.gov.in](https://cybercrime.gov.in)
