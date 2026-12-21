# CreditLens — API & Dependency Security Remediation

**Date:** 2026-12-21  
**Automated Security Test Suite:** `tests/test_security_and_deployment.py` (**11/11 passed**)  
**Secret Scan:** **0 leaks** detected  

---

## 1. Frontend Dependency Security (`next@16.4.4` → `next@16.5.3`)

- Upgraded [frontend/package.json](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/frontend/package.json) & lockfile with exact pins:
  - `"next": "16.5.3"`
  - `"eslint-config-next": "16.5.3"`
- **Result (`npm --prefix frontend audit --omit=dev`):**
  - **Before:** 7 moderate runtime advisories on `next@16.4.4` (including `GHSA-vvgp-ww4w-46vf` affecting Cache Components).
  - **After:** **`0` production vulnerabilities** (0 info, 0 low, 0 moderate, 0 high, 0 critical).
- **Remaining Dev-Only Advisories (`npm audit` including `devDependencies`):**
  - `8` total (`1` critical `cross-spawn@7.0.6` via `eslint@9.39.5`, `7` moderate `minimatch` / `@typescript-eslint/*`).
  - Strictly dev/lint toolchain packages — **not shipped in browser bundle or production server**.
  - Not forced via `npm audit fix --force` to avoid breaking ESLint 9 / Next.js peer compatibility.
- **Browser Security Headers:** Added `poweredByHeader: false`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy` in [frontend/next.config.ts](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/frontend/next.config.ts).
- **Production API URL Guard:** Updated [frontend/lib/api.ts](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/frontend/lib/api.ts) to emit an explicit console error if served on a non-localhost hostname without `NEXT_PUBLIC_API_URL` configured. Zero secrets embedded in client code.

---

## 2. Backend Dependency Security Audit

- Audited [api/requirements-production.txt](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/requirements-production.txt):
  - Switched `xgboost==3.2.0` → **`xgboost-cpu==3.2.0`** (removes unused CUDA/NCCL binary surface).
  - Removed **`httpx==0.28.1`** (unused in runtime API; only needed by test suite), eliminating its decompression advisory (`CVE-2026-142228`) from the deployed container.
  - Core runtime stack (`fastapi==0.162.0`, `starlette==1.11.2`, `uvicorn==0.54.0`, `pydantic==2.14.2`, `scikit-learn==1.6.1`, `pandas==2.3.3`, `joblib==1.6.0`, `xgboost-cpu==3.2.0`): no critical unpatched RCE advisories identified.
  - `pyarrow==25.0.1` note: KMS-token exposure advisory prior to `26.0.0` only applies when reading untrusted encrypted Parquet files; CreditLens reads only trusted, read-only local artifacts without Parquet encryption/KMS.

---

## 3. FastAPI Runtime Protections Implemented

Implemented in [api/app/core/security.py](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/core/security.py), [api/app/core/config.py](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/core/config.py), [api/app/main.py](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/main.py), [api/app/routes/health.py](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/routes/health.py), [api/app/routes/applicants.py](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/routes/applicants.py), and [api/app/routes/predictions.py](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/routes/predictions.py):

1. **Tightened CORS:** Explicit `CORS_ORIGINS` env var; restricted methods (`GET`, `POST`, `OPTIONS`) and headers (`Content-Type`, `Authorization`, `X-API-Key`); automatically disables `allow_credentials` when `*` is present.
2. **HTTP Security Headers Middleware:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-XSS-Protection: 0`, and `Strict-Transport-Security` when `ENVIRONMENT=production`.
3. **Request Body Size Limit Middleware:** Rejects POST/PUT/PATCH payloads > `MAX_REQUEST_BODY_BYTES` (default `65536` bytes / 64 KB) with **`HTTP 413`**.
4. **Sliding-Window Rate Limiter Middleware:** Per-IP thread-safe, bounded-memory (`max_tracked_keys=10,000`) 60-second limiter:
   - Expensive inference endpoints (`/api/applicants/predict-risk`, `/api/applicants/{id}/score`): **`30 req/min`** default (`RATE_LIMIT_INFERENCE_PER_MIN`).
   - General API endpoints: **`180 req/min`** default (`RATE_LIMIT_GENERAL_PER_MIN`).
   - Health probes (`/`, `/api/health`, `/api/health/ready`) and `OPTIONS` preflight exempt.
   - Honors `X-Forwarded-For` behind reverse proxies (`--proxy-headers`).
5. **Optional API-Key Auth (`API_AUTH_KEY`):** Constant-time `hmac.compare_digest` check on `X-API-Key` for `/api/applicants/predict-risk` and `/api/applicants/{id}/score`. Blank = open public demo mode; non-blank = private/protected deployment.
6. **Input Bounds & Deprecated Endpoint Closure:**
   - `sk_id_curr` validated with `Path(..., gt=0, lt=10_000_000)` (`422` on invalid IDs).
   - Deprecated `/api/applicants/sample` now returns **`HTTP 410 Gone`** instead of unhandled `RuntimeError` `500`.
7. **Safe Error Handling:**
   - Global exception handler returns generic `{"detail": "Internal server error."}` (no stack traces or local paths leaked).
   - `/api/health/ready` logs failures server-side and returns `"Readiness check failed: inference engine unavailable."`.
8. **Thread-Safe Bounded Prediction Logging:**
   - Fixed unguarded concurrent write in `predict_applicant_risk()` by routing all appends through locked `append_prediction_entry()`.
   - Bounded to `PREDICTION_LOG_MAX_ENTRIES=5000` to protect ephemeral container disk.
   - `GET /api/predictions/stats` honestly reports `storage_mode: "ephemeral_local_jsonl"`, `ephemeral: true`.
9. **No PySpark in API Process:** Verified via isolated subprocess test that importing `api.app.main` loads zero `pyspark` modules.

---

## 4. Known Remaining Operational Limits

- **Per-instance rate limiter:** In-memory sliding window protects single-container deployments (Cloud Run `max-instances=1`–`2`). Multi-replica production traffic should add edge rate limiting (e.g., Cloud Armor / Cloudflare).
- **Ephemeral prediction log:** Local JSONL resets on container restart/replacement. External persistence (e.g., Postgres/Supabase/Firestore) is intentionally excluded to avoid unnecessary paid infrastructure for this research showcase.
- **No user authentication/RBAC:** Intended as a public read-only research/demo platform; optional `API_AUTH_KEY` protects scoring endpoints if needed.
