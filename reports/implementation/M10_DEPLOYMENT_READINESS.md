# CreditLens — Milestone 10 Deployment Readiness Audit

**Date:** 2026-12-20  
**Deployment Status:** **NOT deployed (local research prototype only).** Do **not** deploy publicly until the Dockerfile blocker and Next.js upgrade below are resolved.

---

## 1. Critical Blocker Found in `Dockerfile` (Pre-Hosting Fix Required)
Lines 32–36 of `Dockerfile` currently copy:
```dockerfile
COPY --chown=user:user api /app/api
COPY --chown=user:user src /app/src
COPY --chown=user:user artifacts /app/artifacts
COPY --chown=user:user data /app/data
COPY --chown=user:user reports /app/reports
```
**Missing two directories required by the Milestone 2 artifact APIs:**
1. **`COPY --chown=user:user configs /app/configs`** — required by `GET /api/data/pipeline-metrics` (`configs/spark.yaml`). Without it, that endpoint returns **HTTP 404** inside Docker.
2. **`COPY --chown=user:user paper/final/repro /app/paper/final/repro`** — required by `GET /api/model/curves`, `GET /api/model/calibration-bins`, `GET /api/research/decision-curves`, `GET /api/research/subgroups`, and `GET /api/model/card` (`frozen_model_curves.json`, `frozen_model_rescoring.json`, `subgroup_flag_rates_validation.json`). Without it, **5 endpoints fail or omit fields** inside Docker.

*(Not edited automatically in M10 — preserve review discipline; apply before the next Docker build.)*

---

## 2. Configuration & Architecture Audit
| Check | Status | Details |
| :--- | :---: | :--- |
| **`.dockerignore` data/model exclusions** | **PASS** | Strictly excludes `dataset/`, `data/bronze/`, `data/silver/`, `data/gold/`, `data/clustering/`, `artifacts/models/random_forest.joblib` (`618 MB`), `frontend/`, `venv/`, `.git/`, `notebooks/`. |
| **Production Python requirements** | **PASS (with note)** | `api/requirements-production.txt` excludes PySpark, Jupyter, Matplotlib, and Streamlit. Note `xgboost==3.2.0` vs Phase 11 evaluation runtime `3.1.1` (SHA-256 checks & rescoring verified under `3.2.0`). |
| **Portable paths & SHA-256 startup** | **PASS** | `PROJECT_ROOT=/app` supported; `/api/health/ready` verified `checksums_verified: true`, `total_features: 256`, `categorical_features: 16`. `GET /api/model/card` dynamically redacts local machine paths (`[local path redacted]`). |
| **CORS & Environment Variables** | **PASS** | `.env.example` documents `PORT`, `PROJECT_ROOT`, `CORS_ORIGINS`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_API_BASE_URL`. Set exact Vercel origin (do not leave `*`) for any public deployment. |
| **Prediction-Log Persistence** | **LIMITATION** | `artifacts/predictions/prediction_log.jsonl` is local ephemeral JSONL. Also note `COPY artifacts /app/artifacts` copies local dev/test log rows unless excluded/reset before hosting. Use a managed database (e.g. Postgres/SQLite volume) if durable audit logs are ever required. |
| **Secrets & Credentials** | **PASS** | `0` leaked API keys, tokens, or private keys detected across repo source/docs. |
| **Auth / Rate Limiting** | **NOT IMPLEMENTED** | No authentication or rate limiting exists — appropriate only for a controlled academic demo, **not** public multi-user production lending. |

---

## 3. Realistic Hosting Recommendation ($0 Student Tier)
- **Frontend:** **Vercel Hobby** (free tier; static Next.js 16 build, `17/17` prerendered pages — upgrade `next` to `16.5.3` first).
- **Backend:** **Hugging Face Spaces (Docker, CPU Basic 2 vCPU / 16 GB RAM)** *if account free-tier Docker Space eligibility is confirmed* — supports FastAPI + XGBoost + PyArrow + frozen artifacts comfortably, sleeps after inactivity (cold-start latency expected), ephemeral filesystem.
  - **Fallback:** **Google Cloud Run** (scale-to-zero, pay-per-request, free monthly quota within limits, requires billing account linked).
- **Not suitable for backend:** Vercel Python Functions (bundle-size limits for XGBoost/SciPy/scikit-learn/PyArrow + model artifacts).
- **Status Reminder:** No hosted URL currently exists — all testing in M0–M10 is local (`127.0.0.1:8000` + `localhost:3000`).
