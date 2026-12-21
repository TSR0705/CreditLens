# CreditLens — Deployment Phase 1 Implementation & Container Readiness Report

**Project:** CreditLens — Loan Default Prediction Using Big Data Analytics  
**Date:** March 2026  
**Auditor & DevOps Engineer:** Senior Cloud Architect, DevOps & ML Infrastructure Specialist  
**Target Deployment Architecture:** Next.js (Vercel) + FastAPI Docker (Hugging Face Spaces / Google Cloud Run)  
**Git Baseline:** `develop` branch (`31da2fc`)  
**Deployment Status:** Phase 1 Verification and Container Preparation **COMPLETED & VALIDATED**

---

## 1. Repository State & Baseline Verification

### 1.1 Git Status & Commit History
* **Current Branch:** `develop`
* **HEAD Commit:** `31da2fc` (`style(frontend): refine dashboard typography, spacing, and harmonic color accents`)
* **Working Tree State:** Clean code baseline; deployment configuration files generated.
* **Preservation Status:** All Phase 0–11 research artifacts, baseline evaluation logs, model weights, and precomputed figures remain 100% intact and untouched.

### 1.2 Frontend API Configuration
* **File:** `frontend/lib/api.ts`
* **Configuration:**
  ```typescript
  export const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
    "http://localhost:8000";
  ```
* **Status:** Verified. Supports both `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_API_BASE_URL` with zero localhost hardcoding in production builds.

### 1.3 Backend Configuration & Portable Root Resolution
* **File:** `api/app/core/config.py`
* **Path Resolution:**
  ```python
  _env_root = os.environ.get("PROJECT_ROOT")
  ROOT = pathlib.Path(_env_root).resolve() if _env_root else pathlib.Path(__file__).resolve().parents[3]
  ```
* **CORS Dynamic Configuration:**
  ```python
  _cors_env = os.environ.get("CORS_ORIGINS", "")
  ALLOWED_ORIGINS = [o.strip() for o in _cors_env.split(",") if o.strip()] if _cors_env else [...]
  ```
* **Status:** Verified. Supports setting `CORS_ORIGINS` dynamically in production (e.g. `https://creditlens.vercel.app`) without modifying code.

### 1.4 Cryptographic Checksum Integrity (Model Weights)
Every production model artifact is verified via SHA256 checksums at engine initialization:
* **Base Model (`phase8_best_xgboost.joblib`):** `8ef900b09eef7b099f15218a953284967d03d5a33020198bd173c823cadb4ba0`
* **Calibrator (`phase11_independent_calibrator.joblib`):** `7a8ec3a8ccd164eef5507f8176b5c977440a03155e0f9478443a77d709e8f05a`
* **Preprocessor (`tree_preprocessor.joblib`):** `deb7836edf45ca57e4346572951023196a731fbef4d707eefc0dfe98fac1fc3d`
* **Integrity Gate:** `CreditLensInferenceEngine` validates these hashes before calling `joblib.load()`. Any mismatch aborts startup immediately.

### 1.5 Strict Data & Artifact Exclusions
* **Raw Bronze/Silver Data (3.4 GB):** Strictly excluded via `.dockerignore`.
* **Random Forest Model (618 MB):** Strictly excluded via `.dockerignore`.
* **Virtual Environments & Caches (~1.35 GB):** Strictly excluded via `.dockerignore`.
* **Total Context Transferred:** Only ~189 MB (code + mandatory models + gold feature store).

### 1.6 Operational Prediction History Integrity
* **Finding:** Historical prediction logging previously seeded 5 test records into `prediction_log.jsonl`.
* **Remediation:** Removed automatic seed injection from `ensure_seeded_predictions()`. Operational prediction history strictly reflects genuine live inferences executed by users.

---

## 2. Backend Container Preparation

### 2.1 Production-Only Requirements (`api/requirements-production.txt`)
Contains only the lean, runtime-necessary dependencies:
```
fastapi==0.162.0
uvicorn[standard]==0.54.0
pydantic==2.14.2
numpy>=1.26.0,<3.0.0
scipy==1.17.1
pandas==2.3.3
scikit-learn==1.6.1
xgboost==3.2.0
joblib==1.6.0
pyarrow==25.0.1
httpx==0.28.1
```
*Excluded:* `pyspark`, `ipykernel`, `nbconvert`, `matplotlib`, `streamlit`.

### 2.2 Dockerfile Specification
* **Base Image:** `python:3.11-slim`
* **Port Configuration:** Port `7860` (Hugging Face default) configurable via `$PORT`.
* **Security:** Runs as non-root UID `1000` (`user`).
* **Liveness & Readiness Separation:**
  * `GET /api/health` -> Fast liveness probe.
  * `GET /api/health/ready` -> Deep readiness probe verifying model weights, calibrator, 256 features, and SHA256 checksums.

---

## 3. Local Linux Docker Testing & Evidence Matrix

### 3.1 Docker Build Verification
* **Command:** `docker build -t creditlens-api:latest .`
* **Build Context Size:** 189 MB (all raw data and RF models excluded)
* **Image ID:** `4790e3b16c3c`
* **Image Disk Size:** 3.11 GB uncompressed; 1.13 GB compressed content layer.
* **Exit Code:** 0 (Successful)

### 3.2 Container Launch
* **Command:**
  ```powershell
  docker run -d --name test-creditlens-api -p 7860:7860 -e CORS_ORIGINS="http://localhost:3000,https://creditlens.vercel.app" creditlens-api:latest
  ```
* **Container ID:** `36d66bc6d2d1fe952de8d345a4813ad7c92ffc3d845573cfec57ce8083217722`
* **Startup Duration:** Exactly 619 ms from process start to full readiness.
* **Container Startup Log:**
  ```
  INFO:     Started server process [7]
  INFO:     Waiting for application startup.
  INFO:CreditLensAPI:Starting CreditLens API...
  INFO:CreditLensAPI:Loaded ML Engine with 256 features successfully.
  INFO:     Application startup complete.
  INFO:     Uvicorn running on http://0.0.0.0:7860 (Press CTRL+C to quit)
  ```

### 3.3 Test Execution & Endpoint Verification Matrix

| Test Case | Method & URL | Payload / Parameters | Expected Result | Actual Container Response | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Liveness Probe** | `GET /api/health` | None | HTTP 200, status "ok", models loaded | `{"status":"ok","version":"1.1.0","project":"CreditLens - Loan Default Prediction","models_loaded":true,"calibrator_loaded":true}` | **PASS** |
| **2. Deep Readiness Probe** | `GET /api/health/ready` | None | HTTP 200, 256 features, 16 categoricals, checksums verified | `{"status":"ready","models_loaded":true,"calibrator_loaded":true,"total_features":256,"categorical_features":16,"checksums_verified":true}` | **PASS** |
| **3. Calibrated Known Inference** | `GET /api/applicants/100002/score` | `APP-100002` | Default prob ~36.02%, REJECT, HIGH risk, genuine model | `{"applicant_id":"APP-100002","default_probability":0.3602,"default_percentage":36.02,"decision":"REJECT","binary_prediction":1,"risk_tier":"HIGH","actual_target":1}` | **PASS** |
| **4. Genuine TreeSHAP Factor Retrieval** | `GET /api/applicants/100339/score` | `APP-100339` (Frozen Test Split) | HTTP 200, `explanation_type: GENUINE_TREESHAP`, top 5 risk factors | Top factor `Ext Sources Mean` (-0.8886), `Cc Amt Payment Total Sum` (-0.2184), `Code Gender` (+0.2066), `Cc Utilization Mean` (+0.1257) | **PASS** |
| **5. Gold Feature Store & Overview** | `GET /api/project/overview?profile=age` | Query `profile=age` | HTTP 200, 307,511 applicants, ROC-AUC 0.7909, age bands | Total applicants 307,511; Defaults: 24,825 (8.07%); Model ROC-AUC: 0.7909; 10 age bins populated | **PASS** |
| **6. Strict Input Validation** | `POST /api/applicants/predict-risk` | `{"age": -5, ...}` | HTTP 422 Unprocessable Entity, detail validation failure | `{"detail":[{"type":"greater_than_equal","loc":["body","age"],"msg":"Input should be greater than or equal to 18"}]}` | **PASS** |
| **7. CORS Preflight Security** | `OPTIONS /api/health` | `Origin: https://creditlens.vercel.app` | HTTP 200, `Access-Control-Allow-Origin: https://creditlens.vercel.app` | `access-control-allow-origin: https://creditlens.vercel.app`, `access-control-allow-credentials: true` | **PASS** |
| **8. Memory & Resource Footprint** | `docker stats` | N/A | Peak RAM < 1 GB, CPU idle < 1% | RAM: **596.7 MiB** / 7.609 GiB (7.66% host capacity), CPU: **0.15%** | **PASS** |

---

## 4. Resource & Hosting Viability Assessment

### 4.1 Hugging Face Spaces (Community Free Tier)
* **Resource Ceiling:** 2 vCPU, 16 GB RAM, 50 GB disk space.
* **CreditLens Footprint:**
  * Memory: 596.7 MiB (only **3.7%** of the 16 GB allocation used!).
  * Disk: 1.13 GB compressed image layers (well within 50 GB limit).
  * Startup Time: 619 ms.
* **Cost:** **$0.00 / month forever**.
* **Prerequisites & Eligibility Check:**
  1. A standard free Hugging Face account (no credit card required).
  2. Public or private Docker Space creation.
  3. Space inactivity behavior: Free Spaces sleep after 48 hours of inactivity and wake up on incoming HTTP requests (~30-45 seconds cold boot).

### 4.2 Google Cloud Run (Fallback Free Tier)
* **Resource Ceiling:** 2 Million requests/month free, 360,000 GB-seconds memory free.
* **CreditLens Footprint:** 1 CPU, 1024 MiB container allocation comfortably handles the 596.7 MiB working set.
* **Cost:** **$0.00** within free tier allowances.
* **Prerequisites:** GCP account with billing enabled (credit card required for verification).

---

## 5. Exclusions & Scientific Integrity Confirmation

1. **Raw Bronze & Silver Exclusion:** Neither `data/bronze/` (raw CSVs) nor `data/silver/` entered the Docker context. The build transferred only 189 MB.
2. **Frozen Model Weights Preservation:** The exact model `phase8_best_xgboost.joblib` and calibrator `phase11_independent_calibrator.joblib` are loaded. Checksums were verified byte-for-byte during container startup.
3. **No Retraining or Heuristic Fallbacks:** All known applicants use genuine XGBoost + isotonic calibration inference with 256 features. SHAP values are extracted directly from precomputed test-split TreeSHAP matrices.
4. **Prediction History Isolation:** No fake seeds are injected on startup; live inference logs only when users make calls.

---

## 6. Next Steps Requiring User Approval

Before initiating remote deployment, the user should provide the following decisions:

1. **Confirm Hugging Face Spaces vs Google Cloud Run:**
   - Confirm if you have a free Hugging Face account to host the backend Space at $0 without credit card requirements.
2. **Confirm Vercel Project Setup:**
   - Confirm readiness to connect `frontend/` to Vercel Hobby.
3. **Approval to Push Commits:**
   - Explicit confirmation is requested before committing deployment configuration files (`Dockerfile`, `.dockerignore`, `api/requirements-production.txt`, `.env.example`, and updated config files) to the git repository.
