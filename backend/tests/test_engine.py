"""Automated tests for TRUTH SHIELD AI rule engine, SSRF protection, PII masking, and API."""
from fastapi.testclient import TestClient

from backend.main import app, assert_ssrf_safe, mask_pii, run_rule_scorer

client = TestClient(app)


def test_lottery_otp_scam_flagged_high():
    msg = (
        "Congratulations! You won ₹25,00,000. Click this link immediately "
        "and provide your bank OTP to receive your prize."
    )
    res = run_rule_scorer(msg, "message")
    assert res["rule_score"] >= 60
    assert res["verdict"] == "SCAM"
    assert len(res["red_flags"]) >= 2


def test_telugu_kyc_scam_detected():
    msg = "అత్యవసరం! మీ బ్యాంక్ ఖాతా కేవైసీ ముగిసింది. వెంటనే ఓటీపీ చెప్పండి."
    res = run_rule_scorer(msg, "message")
    assert res["rule_score"] >= 60
    assert res["verdict"] == "SCAM"


def test_benign_message_low_risk():
    res = run_rule_scorer("Hey, are we meeting at 5 PM for coffee?", "message")
    assert res["rule_score"] < 30
    assert res["verdict"] == "LIKELY_SAFE"
    assert res["red_flags"] == []


def test_ssrf_blocks_private_and_metadata_ips():
    for blocked in [
        "http://127.0.0.1/admin",
        "http://localhost:8000/secret",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/internal",
        "file:///etc/passwd",
    ]:
        safe, _ = assert_ssrf_safe(blocked)
        assert safe is False


def test_pii_masking():
    masked = mask_pii("Call 9876543210 or email priya.sharma@example.com with card 1234567890123456")
    assert "9876543210" not in masked
    assert "priya.sharma@" not in masked
    assert "1234567890123456" not in masked


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
