# CreditLens — Security & Dependency Summary

## 1. Frontend Security (`frontend/`)
- **Next.js `16.5.3` & `eslint-config-next@16.5.3`** pinned in `frontend/package.json`.
- `npm --prefix frontend audit --omit=dev`: **`0` production vulnerabilities** (resolved all 7 moderate `next@16.4.4` advisories including `GHSA-vvgp-ww4w-46vf` for Cache Components).
- Remaining `8` advisories in full `npm audit` are strictly dev-only ESLint toolchain packages (`cross-spawn`, `minimatch`, `@typescript-eslint/*`) — never shipped to the browser bundle or production server.
- Browser security headers configured in `frontend/next.config.ts` (`poweredByHeader: false`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- Missing production API URL logs an explicit error instead of silently leaking requests to localhost; zero secrets embedded in client JavaScript.

## 2. Backend Security (`api/`)
Implemented in `api/app/core/security.py`, `api/app/main.py`, and route modules:
- **Explicit CORS allowlist** (`CORS_ORIGINS`); restricts methods (`GET`, `POST`, `OPTIONS`) and headers (`Content-Type`, `Authorization`, `X-API-Key`); disables `allow_credentials` if `*` is ever set.
- **Security headers middleware:** `nosniff`, `DENY`, `strict-origin-when-cross-origin`, `Permissions-Policy`, `X-XSS-Protection: 0`, and `Strict-Transport-Security` when `ENVIRONMENT=production`.
- **Request size limit:** Rejects oversized POST/PUT/PATCH payloads (`> 64 KB`) with `HTTP 413`.
- **Per-IP sliding-window rate limiter:** `30 req/min` on inference endpoints, `180 req/min` general, exempting `/`, `/api/health`, `/api/health/ready`, and `OPTIONS` preflight (`HTTP 429` + `Retry-After`).
- **Optional API-key auth:** Constant-time `hmac.compare_digest` check on `X-API-Key` when `API_AUTH_KEY` is configured.
- **Input validation & deprecated route closure:** `sk_id_curr` bounded (`1`–`9,999,999`); deprecated `/api/applicants/sample` returns `HTTP 410 Gone`.
- **Safe error handling:** Global exception handler and `/api/health/ready` never leak stack traces or filesystem paths.
- **Artifact integrity:** SHA-256 checksums of the 3 frozen inference `.joblib` files verified on startup (`CreditLensInferenceEngine`).
- **Zero PySpark at runtime:** Subprocess isolation test confirms `api.app.main` never imports `pyspark`.
- **Production Python image:** CPU-only `xgboost-cpu==3.2.0` and unused `httpx` removed; runs as non-root `uid=1000(user)`.

## 3. Verification
- Secret scan across repository text/config files: **`0` leaks**.
- Dedicated regression suite: `tests/test_security_and_deployment.py` (**11/11 passed**).
