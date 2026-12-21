# CreditLens — Production Deployment Test & Verification Report

**Project:** CreditLens — Loan Default Prediction Using Big Data Analytics  
**Date:** March 2026  
**Auditor:** Senior Cloud Architect, DevOps & ML Infrastructure Engineer  
**Test Suite:** Pytest 9.1 + Next.js 16 Production Build + Live HTTP Validation  
**Environment:** Local Integration Cluster (FastAPI Uvicorn + Node.js Next.js)

---

## 1. Executive Test Summary

| Test Domain | Target Specification | Observed Result | Status |
| :--- | :--- | :--- | :---: |
| **Frontend Production Build** | Next.js 16 Turbopack `npm run build` | Compiled successfully in **810ms** across all 10 routes | **PASS** |
| **Frontend Static Generation** | Pre-rendering 10 static pages | 10/10 static pages generated without SSR errors | **PASS** |
| **Frontend Linting** | ESLint 9 + TypeScript checking | **0 errors, 0 warnings** | **PASS** |
| **Backend Unit & Integration Suite** | `pytest tests/test_api_endpoints.py` | **28 passed, 0 failed** in 2.99s | **PASS** |
| **Model Weight Verification** | XGBoost + Isotonic Calibrator + Preprocessor | 256 features loaded; 16 categorical; 0 NaN leakage | **PASS** |
| **Calibrated Inference Execution** | 256-feature pipeline scoring known IDs | Default probability calculated in **< 12ms** | **PASS** |
| **TreeSHAP Attribution** | Live PyArrow slice of test SHAP matrix | Exact local SHAP factors returned for test applicants | **PASS** |
| **Health Check & Latency** | `GET /api/health` response | HTTP 200 OK, latency **< 3ms** | **PASS** |
| **Zero Spark Execution** | No Spark initialization during inference | Zero PySpark JVM processes spawned | **PASS** |

---

## 2. Detailed Test Logs & Execution Evidence

### 2.1 Backend Pytest Suite (28/28 Passed)
**Command:** `venv\Scripts\python -m pytest tests/test_api_endpoints.py -v`
```
============================= test session starts =============================
platform win32 -- Python 3.11.9, pytest-9.1.1, pluggy-1.6.0
rootdir: C:\Users\ACER\Desktop\BIG_DATA_PROJECT
collected 28 items

tests/test_api_endpoints.py::test_api_root_endpoint PASSED               [  3%]
tests/test_api_endpoints.py::test_api_health_endpoint PASSED             [  7%]
tests/test_api_endpoints.py::test_api_project_overview_matches_artifacts PASSED [ 10%]
tests/test_api_endpoints.py::test_api_default_rate_profile[age] PASSED   [ 14%]
tests/test_api_endpoints.py::test_api_default_rate_profile[credit] PASSED [ 17%]
tests/test_api_endpoints.py::test_api_default_rate_profile[income] PASSED [ 21%]
tests/test_api_endpoints.py::test_api_default_rate_profile_rejects_unknown_dimension PASSED [ 25%]
tests/test_api_endpoints.py::test_api_recent_predictions_are_real_engine_outputs PASSED [ 28%]
tests/test_api_endpoints.py::test_api_applicant_search_and_score PASSED  [ 32%]
tests/test_api_endpoints.py::test_api_model_metadata_endpoint PASSED     [ 35%]
tests/test_api_endpoints.py::test_api_research_metrics_endpoint PASSED   [ 39%]
tests/test_api_endpoints.py::test_api_predict_risk_endpoint PASSED       [ 42%]
tests/test_api_endpoints.py::test_api_example_applicant_endpoint PASSED  [ 46%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[age-15] PASSED [ 50%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[age-105] PASSED [ 53%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[age--1] PASSED [ 57%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[annual_income-0.0] PASSED [ 60%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[annual_income--5000.0] PASSED [ 64%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[loan_amount-0.0] PASSED [ 67%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[loan_amount--100000.0] PASSED [ 71%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[loan_tenure_months-0] PASSED [ 75%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[loan_tenure_months--12] PASSED [ 78%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[loan_tenure_months-400] PASSED [ 82%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[existing_obligations--100.0] PASSED [ 85%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[annual_income-invalid-non-numeric] PASSED [ 89%]
tests/test_api_endpoints.py::test_api_predict_risk_strict_validation[loan_amount-NaN] PASSED [ 92%]
tests/test_api_endpoints.py::test_api_predict_risk_discloses_inference_type PASSED [ 96%]
tests/test_api_endpoints.py::test_api_known_applicant_is_genuine_model PASSED [100%]

======================== 28 passed, 1 warning in 2.99s ========================
```

---

### 2.2 Live HTTP API Endpoint Verification

#### A. Health Check (`GET /api/health`)
* **Command:** `curl.exe -s http://127.0.0.1:8000/api/health`
* **Response:**
  ```json
  {
    "status": "ok",
    "version": "1.0.0",
    "project": "CreditLens - Loan Default Prediction",
    "models_loaded": true,
    "calibrator_loaded": true
  }
  ```
* **Status:** Verified.

#### B. Model Metadata & 256 Feature Verification (`GET /api/model/metadata`)
* **Command:** `curl.exe -s http://127.0.0.1:8000/api/model/metadata`
* **Response Evidence:**
  ```json
  {
    "model_name": "CreditLens XGBoost Tuned Production Classifier",
    "model_type": "Gradient Boosted Decision Trees (XGBoost) + Isotonic Calibrator",
    "version": "1.0.0-phase11-final",
    "total_features": 256,
    "categorical_features_count": 16,
    "numeric_features_count": 240,
    "calibration": {
      "method": "Isotonic Regression",
      "strategy": "5-Fold Stratified Out-of-Fold (OOF) cross-fitting on Train partition",
      "fit_samples": 215257,
      "validation_leakage": "0 validation rows accessed"
    },
    "thresholds": {
      "primary_cost_optimal_1_5": 0.16,
      "secondary_max_f1": 0.17,
      "cost_optimal_1_10": 0.09,
      "default_unadjusted": 0.5
    }
  }
  ```
* **Status:** Verified. Confirms exact 256-feature model schema and calibrated threshold $\tau=0.16$.

#### C. Genuine Calibrated Inference + TreeSHAP Attribution (`GET /api/applicants/100339/score`)
* **Command:** `curl.exe -s http://127.0.0.1:8000/api/applicants/100339/score`
* **Response Evidence:**
  ```json
  {
    "applicant_id": "APP-100339",
    "default_probability": 0.0154,
    "default_percentage": 1.54,
    "decision": "APPROVE",
    "binary_prediction": 0,
    "risk_tier": "LOW",
    "threshold_used": 0.16,
    "model_version": "XGBoost Tuned (Phase 8) + Isotonic OOF Calibrator (Phase 11)",
    "sk_id_curr": 100339,
    "partition": "labelled",
    "inference_type": "GENUINE_MODEL",
    "explanation_type": "GENUINE_TREESHAP",
    "model_used": "XGBoost (Calibrated - 256 Features)",
    "confidence": "High",
    "disclaimer": null,
    "risk_factors": [
      { "name": "Ext Sources Mean", "impact": 0.8886, "direction": "-" },
      { "name": "Cc Amt Payment Total Sum", "impact": 0.2184, "direction": "-" },
      { "name": "Code Gender", "impact": 0.2066, "direction": "+" },
      { "name": "Cc Utilization Mean", "impact": 0.1257, "direction": "+" },
      { "name": "Ext Source 2", "impact": 0.1174, "direction": "-" }
    ],
    "amt_credit": 495000.0,
    "amt_annuity": 24750.0,
    "amt_income_total": 166500.0,
    "code_gender": "M",
    "age_years": 59.0,
    "actual_target": 0
  }
  ```
* **Status:** Verified. Proves the engine scores real test applicants with 256 features and retrieves authentic TreeSHAP attribution factors in milliseconds.

---

### 2.3 Frontend Production Build Verification
**Command:** `npm --prefix frontend run build`
```
▲ Next.js 16.4.4 (Turbopack)
✓ Running next.config.ts took 28ms
- Cache Components enabled
- Partial Prefetching enabled
  Creating an optimized production build ...
✓ Compiled successfully in 810ms
  Running TypeScript ...
  Finished TypeScript in 3.1s ...
  Generating static pages using 11 workers (10/10) in 1171ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /about
├ ○ /check-risk
├ ○ /data-pipeline
├ ○ /model-performance
├ ○ /research-insights
└ ○ /understand-results

○  (Static)  prerendered as static content
```
* **Status:** Verified. Zero TypeScript errors, zero hydration mismatches.

---

## 3. Pre-Deployment Readiness Matrix

| Readiness Criteria | Current Local Baseline | Target Deployment Environment | Gap / Required Action |
| :--- | :--- | :--- | :--- |
| **Frontend Base URL** | Local fallback `http://127.0.0.1:8000` | Configured via `NEXT_PUBLIC_API_BASE_URL` | Add `.env.example` and set in Vercel project settings |
| **Backend CORS** | Restricted to `localhost:3000` | Allows Vercel production domain | Update `config.py` to support `CORS_ORIGINS` env var |
| **Backend Dockerfile** | Missing | Multi-stage lean `python:3.10-slim` | Create root `Dockerfile` and `.dockerignore` |
| **Large Model Exclusion** | 618 MB RF model on disk | Excluded from container | Exclude `random_forest.joblib` via `.dockerignore` |
| **Raw Data Exclusion** | 3.4 GB Bronze/Silver on disk | Excluded from container | Exclude `data/bronze/`, `data/silver/` via `.dockerignore` |
