# CreditLens — Milestone 10 End-to-End QA Report

**Date:** 2026-12-20  
**Environment:** Local Windows host · FastAPI (`127.0.0.1:8000`) · Next.js 16.4.4 production build (`http://localhost:3000`)

---

## 1. Automated Test & Build Results
| Check | Command | Result |
| :--- | :--- | :--- |
| **Backend Pytest Suite** (API + M2 + Phase 10/11) | `pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py tests/test_phase10_*.py tests/test_phase11_*.py -q` | **`92 passed, 16 warnings in 29.13s`** |
| **Frontend TypeScript** | `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit` | **`PASS (0 errors)`** |
| **Frontend ESLint** | `npm --prefix frontend run lint` | **`PASS (0 errors, 0 warnings)`** |
| **Next.js Production Build** | `npm --prefix frontend run build` | **`exit 0` (`17/17` static pages prerendered)** *(primary checkout `16.4.4` reminder emitted on first run)* |
| **Paper Numerical Audit** *(from M9)* | `paper/final/repro/check_numbers.py` | **`251 passed, 0 failed`** |

*(Spark ETL tests `test_bronze/silver/gold/features/clustering/split/schemas/phase1_profile` require offline Spark/data run and were not re-executed in M10 to avoid touching ETL outputs.)*

---

## 2. Live API Sweep (19 GET + 2 POST — All Passed)
- `GET /api/health` → **HTTP 200**
- `GET /api/health/ready` → **HTTP 200** (`models_loaded: true`, `calibrator_loaded: true`, `total_features: 256`, `categorical_features: 16`, `checksums_verified: true`)
- `GET /api/project/overview` → **HTTP 200** (`307,511`, `24,825`, `0.7909 ROC-AUC`)
- `GET /api/applicants/100339/score` → **HTTP 200** (`default_probability: 0.0154`, `LOW`, `threshold_used: 0.16`, `inference_type: GENUINE_MODEL`, `explanation_type: GENUINE_TREESHAP`, `model_used: XGBoost (Calibrated - 256 Features)`)
- `GET /api/applicants/999999999/score` → **HTTP 404** *(expected)*
- `GET /api/applicants/example`, `/api/research/metrics`, `/api/research/decision-curves?cost_ratio=5:1` (`τ*=0.16`, 99 rows), `/api/research/experiments?limit=50` (`32` COMPLETED), `/api/research/subgroups` (`8` rows, `46,127`, `0.7909`), `/api/model/curves` (all 4 val/test/model variants), `/api/model/card` (`5` ledger rows, local path redacted), `/api/model/calibration-bins`, `/api/data/pipeline-metrics`, `/api/data/dictionary?limit=5` (`256` total: `240` numeric + `16` categorical), `/api/predictions/history?limit=5` (`250` at API sweep time; `257` after browser sweep) → **all HTTP 200**
- `POST /api/applicants/predict-risk` (valid 6-input heuristic) → **HTTP 200** with **`inference_type: ILLUSTRATIVE_HEURISTIC`** (`is_genuine: False` — cannot masquerade as XGBoost)
- `POST /api/applicants/predict-risk` (malformed negative inputs) → **HTTP 422** *(expected)*

---

## 3. 14-Route Browser Sweep (`1440×900`, Plus Invalid Lookup)
**Result: `14 / 14` PASS · `0` console errors · `0` unexpected HTTP ≥ 400 errors** *(1 intentional `404` during `/understand-results?id=999999999` error-handling verification)*.

- `/` · `/check-risk` · `/understand-results?id=100339` · `/model-performance` · `/decision-analysis` · `/data-pipeline` · `/research-insights` · `/experiments` · `/fairness-audit` · `/prediction-history` · `/feature-dictionary` · `/model-card` · `/calibration` · `/about` — **ALL PASS**
- Invalid applicant lookup (`/understand-results?id=999999999`) — **PASS** (clean error banner + back link, zero crash, zero fallback to another applicant).
- Host-verified final dashboard screenshot: `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/e21db437-dc31-4070-81cc-6d24dd2ff416/final_step_43.png`.

### Minor Non-Blocking Cosmetic Note Spotted
- On `/calibration`, the Reliability Diagram horizontal legend sits slightly close to the x-axis title (`margin.b` can be bumped slightly from `46` to `64` during future visual polish).
- Previous responsive checks (`768×1024`, `390×844`) verified zero page-level horizontal overflow across core & new pages (M4–M7).
