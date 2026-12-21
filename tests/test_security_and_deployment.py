"""Security, hardening, and deployment-readiness regression tests for CreditLens API."""

from concurrent.futures import ThreadPoolExecutor
import json
import sys
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.app.core import config as cfg
from api.app.core import security as sec
from api.app.main import app
from api.app.services import prediction_log


def _get_rate_limiter():
    stack = app.middleware_stack
    while stack is not None:
        if isinstance(stack, sec.RateLimitMiddleware):
            return stack
        stack = getattr(stack, "app", None)
    return None


def test_no_pyspark_loaded_during_api_startup():
    import subprocess

    r = subprocess.run(
        [
            sys.executable,
            "-c",
            "import sys; import api.app.main; "
            "bad=[m for m in sys.modules if m=='pyspark' or m.startswith('pyspark.')]; "
            "assert not bad, bad",
        ],
        capture_output=True,
        text=True,
    )
    assert r.returncode == 0, f"pyspark imported during API import: {r.stderr}"


def test_security_headers_present():
    client = TestClient(app)
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert r.headers.get("x-frame-options") == "DENY"
    assert r.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "geolocation=()" in r.headers.get("permissions-policy", "")
    assert r.headers.get("x-xss-protection") == "0"


def test_request_body_size_limit_rejects_oversized_post():
    client = TestClient(app)
    oversized = {"padding": "x" * (cfg.MAX_REQUEST_BODY_BYTES + 1024)}
    r = client.post(
        "/api/applicants/predict-risk",
        content=json.dumps(oversized),
        headers={"Content-Type": "application/json"},
    )
    assert r.status_code == 413


def test_deprecated_sample_endpoint_returns_410():
    client = TestClient(app)
    r = client.get("/api/applicants/sample")
    assert r.status_code == 410
    assert "deprecated" in r.json()["detail"].lower()


def test_invalid_applicant_id_bounds_rejected():
    client = TestClient(app)
    assert client.get("/api/applicants/0/score").status_code == 422
    assert client.get("/api/applicants/-5/score").status_code == 422
    assert client.get("/api/applicants/999999999/score").status_code == 422


def test_cors_allows_configured_and_blocks_unknown_origin():
    client = TestClient(app)
    ok = client.options(
        "/api/health",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"},
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"

    blocked = client.options(
        "/api/health",
        headers={"Origin": "https://evil.example.com", "Access-Control-Request-Method": "GET"},
    )
    assert blocked.headers.get("access-control-allow-origin") is None


def test_prediction_stats_discloses_ephemeral_storage_metadata():
    client = TestClient(app)
    r = client.get("/api/predictions/stats")
    assert r.status_code == 200
    body = r.json()
    assert "logged_predictions" in body
    assert body["storage_mode"] in ("local_jsonl", "ephemeral_local_jsonl")
    assert isinstance(body["ephemeral"], bool)
    assert isinstance(body["max_entries"], int)


def test_readiness_does_not_leak_exception_details():
    client = TestClient(app)
    with patch("api.app.routes.health.get_inference_engine", side_effect=RuntimeError("C:\\secret\\path\\boom")):
        r = client.get("/api/health/ready")
    assert r.status_code == 503
    detail = r.json()["detail"]
    assert "secret" not in detail.lower()
    assert "c:\\" not in detail.lower()
    assert "boom" not in detail.lower()


def test_optional_api_key_enforcement():
    client = TestClient(app)
    payload = {
        "age": 35,
        "annual_income": 700000.0,
        "employment_type": "Salaried",
        "loan_amount": 500000.0,
        "loan_tenure_months": 36,
        "existing_obligations": 5000.0,
    }
    with patch.object(sec, "API_AUTH_KEY", "test-secret-key-123"):
        r_missing = client.post("/api/applicants/predict-risk", json=payload)
        assert r_missing.status_code == 401
        r_wrong = client.post("/api/applicants/predict-risk", json=payload, headers={"X-API-Key": "wrong"})
        assert r_wrong.status_code == 401
        r_ok = client.post("/api/applicants/predict-risk", json=payload, headers={"X-API-Key": "test-secret-key-123"})
        assert r_ok.status_code == 200
        # Health endpoint remains open even when API_AUTH_KEY is enabled
        assert client.get("/api/health").status_code == 200


def test_rate_limiter_enforces_429_and_exempts_health():
    client = TestClient(app)
    # Trigger middleware stack build
    client.get("/api/health")
    rl = _get_rate_limiter()
    assert rl is not None
    old_inf = rl.inference_limit
    rl.reset()
    rl.inference_limit = 2
    try:
        ip_hdr = {"X-Forwarded-For": "203.0.113.77"}
        assert client.get("/api/applicants/0/score", headers=ip_hdr).status_code == 422
        assert client.get("/api/applicants/0/score", headers=ip_hdr).status_code == 422
        r3 = client.get("/api/applicants/0/score", headers=ip_hdr)
        assert r3.status_code == 429
        assert "retry-after" in r3.headers
        # Health probe remains exempt
        assert client.get("/api/health", headers=ip_hdr).status_code == 200
    finally:
        rl.inference_limit = old_inf
        rl.reset()


def test_concurrent_prediction_log_writes_remain_valid_jsonl(tmp_path):
    log_file = tmp_path / "prediction_log.jsonl"
    with patch.object(prediction_log, "PREDICTION_LOG_PATH", log_file), patch.object(
        prediction_log, "PREDICTION_LOG_MAX_ENTRIES", 50
    ):
        def _write(i: int):
            prediction_log.append_prediction_entry({"id": i, "probability": 0.1 + i * 0.01})

        with ThreadPoolExecutor(max_workers=8) as ex:
            list(ex.map(_write, range(20)))

        lines = [ln for ln in log_file.read_text(encoding="utf-8").splitlines() if ln.strip()]
        assert len(lines) == 20
        parsed = [json.loads(ln) for ln in lines]
        assert {p["id"] for p in parsed} == set(range(20))
