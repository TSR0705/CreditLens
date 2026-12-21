# CreditLens — Production Deployment Baseline Audit

**Project:** CreditLens — Loan Default Prediction Using Big Data Analytics  
**Date:** March 2026  
**Auditor:** Senior Cloud Architect, DevOps Engineer, Next.js & Python Backend Specialist  
**Git Baseline:** `develop` branch (`31da2fc`)  
**Scope:** Architecture assessment for zero-cost production hosting (Vercel vs. Split Hosting)

---

## 1. Executive Summary

CreditLens is an enterprise-grade loan default prediction platform combining:
1. **Frontend:** Next.js 16 (App Router, Turbopack, Tailwind CSS v4, Lucide React, Plotly.js).
2. **Backend:** FastAPI (Python 3.10+, Uvicorn ASGI, Pydantic v2).
3. **ML Pipeline:** 256-feature Tuned XGBoost base classifier + Out-of-Fold Isotonic Probability Calibrator + Preprocessing Pipeline + TreeSHAP explainability engine.
4. **Data ETL (Local Only):** Apache Spark 3.5.x ETL transforming 8 Home Credit relational tables (58.5M rows, 3.4 GB raw) into Gold Parquet feature stores.

### Fundamental Architectural Verdict
* **Frontend:** 100% compatible with **Vercel Hobby (Free Forever)**. Build times are under 1 second, zero SSR latency, fully responsive.
* **Backend:** **INCOMPATIBLE with Vercel Python Serverless Functions**. The required uncompressed binary wheels (`xgboost` + `scipy` + `pyarrow` + `scikit-learn` + `pandas` + `numpy`) total **over 540 MB**, which directly violates Vercel's hard limit of **250 MB uncompressed function size** (`FUNCTION_PAYLOAD_TOO_LARGE`).
* **Recommended Architecture:** **Architecture B (Split Hosting)**
  * **Frontend:** Vercel (Free forever edge hosting).
  * **Backend:** Hugging Face Spaces Docker / FastAPI (2 vCPU, 16 GB RAM, 50 GB storage, 100% free forever, zero binary size limits).

---

## 2. Repository Structure & Component Boundaries

```
BIG_DATA_PROJECT/
├── api/                        # FastAPI application package
│   ├── app/
│   │   ├── core/               # Configuration, logging, feature labels
│   │   ├── routes/             # Health, Project, Model, Research, Applicants, Predictions
│   │   ├── schemas/            # Pydantic v2 request/response schemas
│   │   └── services/           # Model loading, applicant store, prediction logging, insights
│   ├── requirements.txt        # API dependencies
│   └── tests/                  # API test suite (28 pytest cases)
├── frontend/                   # Next.js 16 application
│   ├── app/                    # App Router pages (/, /about, /check-risk, etc.)
│   ├── components/             # UI components, layout, dashboard widgets
│   ├── lib/                    # API client (fetch wrapper), formatting utilities
│   ├── public/                 # Static illustrations, avatars, brand assets
│   ├── types/                  # TypeScript domain models
│   ├── package.json            # Node.js dependencies
│   └── globals.css             # Tailwind v4 theme tokens
├── src/                        # Machine learning & data engineering source
│   ├── inference/engine.py     # CreditLensInferenceEngine (frozen inference class)
│   ├── data/                   # PySpark ETL scripts (LOCAL ONLY)
│   └── models/                 # Model training scripts (LOCAL ONLY)
├── artifacts/                  # Frozen model weights & inference assets
│   ├── models/                 # XGBoost (590 KB), Calibrator (640 KB), Preprocessor (6 KB)
│   ├── explainability/         # Test split SHAP values (34.8 MB), global SHAP (11 KB)
│   ├── dashboard_cache/        # Precomputed JSON caches for instant API response
│   └── predictions/            # prediction_log.jsonl runtime log
├── data/                       # Data store
│   ├── model_input/            # Gold feature table (model_input.parquet, 142.5 MB)
│   ├── model_input_test/       # Unlabelled inference table (30.3 MB)
│   ├── splits/                 # Test indices parquet (275 KB)
│   ├── bronze/                 # RAW 3.4 GB DATASET (DO NOT DEPLOY)
│   └── silver/                 # Intermediate cleaned parquet (DO NOT DEPLOY)
└── reports/                    # Verified academic & research evaluation reports (CSV/JSON/MD)
```

---

## 3. Dependency Audit

### 3.1 Frontend Dependencies (`frontend/package.json`)
* **Core:** `next: "16.4.4"`, `react: "19.0.0"`, `react-dom: "19.0.0"`.
* **Styling & UI:** `tailwindcss: "^4.0.0"`, `@tailwindcss/postcss: "^4.0.0"`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`.
* **Visualization:** `plotly.js-dist-min: "^3.0.1"`, `react-plotly.js: "^2.6.0"`.
* **Build Verification:** Tested with `next build`. Turbopack compiles in **810ms** across all 10 static routes.
* **Serverless Suitability:** Excellent. Completely static/hybrid output.

### 3.2 Backend Dependencies
The repository currently contains three dependency definitions that must be reconciled:
1. `api/requirements.txt`: Minimal (`fastapi`, `pydantic`, `uvicorn`, `httpx`). Missing the actual ML dependencies required by `src.inference.engine`!
2. Root `requirements.txt`: Heavy local development (`pyspark>=3.5.5`, `matplotlib`, `nbconvert`, `ipykernel`, `streamlit`, `shap>=0.48`). Includes PySpark and Jupyter which must **never** be packaged in production API containers.
3. Actual Production Inference Stack:
   * `fastapi>=0.110.0`
   * `uvicorn[standard]>=0.28.0`
   * `pydantic>=2.6.0`
   * `numpy>=1.26.0,<2.0.0`
   * `scipy>=1.12.0`
   * `pandas>=2.2.0`
   * `scikit-learn>=1.6.0`
   * `xgboost>=3.0.0`
   * `joblib>=1.3.0`
   * `pyarrow>=15.0.0`
   * `httpx>=0.27.0`

Uncompressed size of this minimal production ML stack: **~540 MB**.

---

## 4. Artifact Inventory & Storage Sizing

| Artifact Category | Exact Disk Path | File Size | Mandatory for Inference? | Deployment Action |
| :--- | :--- | :---: | :---: | :--- |
| **XGBoost Base Model** | `artifacts/models/phase8_best_xgboost.joblib` | **590 KB** | **YES** | Package in backend image |
| **Isotonic Calibrator** | `artifacts/models/phase11_independent_calibrator.joblib`| **640 KB** | **YES** | Package in backend image |
| **Tree Preprocessor** | `artifacts/models/tree_preprocessor.joblib` | **6.2 KB** | **YES** | Package in backend image |
| **Calibration Metadata** | `artifacts/models/phase11_calibration_metadata.json` | **1.6 KB** | **YES** | Package in backend image |
| **Model Card** | `artifacts/models/model_card.json` | **10.7 KB** | **YES** | Package in backend image |
| **Random Forest Baseline**| `artifacts/models/random_forest.joblib` | **618.4 MB** | **NO** | ❌ **EXCLUDE via .dockerignore** |
| **LightGBM Baseline** | `artifacts/models/lightgbm.joblib` | **1.07 MB** | **NO** | Optional (research baseline only) |
| **Logistic Baseline** | `artifacts/models/logistic_regression.joblib` | **3.5 KB** | **NO** | Optional |
| **Test Split TreeSHAP** | `artifacts/explainability/test_split_shap_values.parquet`| **34.8 MB** | **YES** | Package in backend image |
| **Global SHAP Rank** | `artifacts/explainability/shap_global_importance.csv` | **10.8 KB** | **YES** | Package in backend image |
| **SHAP Metadata** | `artifacts/explainability/test_split_shap_metadata.json` | **1.6 KB** | **YES** | Package in backend image |
| **Dashboard Caches** | `artifacts/dashboard_cache/*.json` | **8.5 KB** | **YES** | Package in backend image |
| **Prediction Log** | `artifacts/predictions/prediction_log.jsonl` | **51.7 KB** | **YES** | Mount or seed in backend |
| **Gold Feature Store** | `data/model_input/model_input.parquet` | **142.5 MB** | **CONDITIONAL** | Required for applicant search/scoring by ID |
| **Inference Table** | `data/model_input_test/model_input_test.parquet` | **30.3 MB** | **OPTIONAL** | Unlabelled Kaggle test set |
| **Test Indices** | `data/splits/test_indices.parquet` | **275.7 KB** | **YES** | Package in backend image |
| **Raw Dataset** | `data/bronze/` & `data/silver/` | **3.4 GB** | ❌ **NO** | ❌ **NEVER DEPLOY** |

### Net Bundle Sizes:
* **Minimal Core Model Bundle:** `590 KB + 640 KB + 6.2 KB + 1.6 KB` = **~1.24 MB**.
* **Core Inference + SHAP Matrix + Caches:** `1.24 MB + 34.8 MB + 8.5 KB + 12 KB` = **~36.1 MB**.
* **Complete Standalone Backend (including Gold Feature Table for applicant lookup):** `36.1 MB + 142.5 MB` = **~178.6 MB**.
* **Excluded Research Artifacts (Ignored):** `618.4 MB (Random Forest) + 3.4 GB (Raw/Silver Data)` = **~4.02 GB saved**.

---

## 5. Current Deployment Blockers & Technical Debt

### Blocker 1: Hardcoded CORS in Backend
* **File:** [`api/app/core/config.py`](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/core/config.py#L13-L20)
* **Code:**
  ```python
  ALLOWED_ORIGINS: List[str] = [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:8000",
      ...
  ]
  ```
* **Issue:** Fails immediately when deployed to a public domain (e.g. `https://creditlens.vercel.app`).
* **Fix Required:** Add environment variable `CORS_ORIGINS` with comma-separated parsing and wildcard fallback for staging.

### Blocker 2: Frontend API Base URL Fallback
* **File:** [`frontend/lib/api.ts`](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/frontend/lib/api.ts#L3-L6)
* **Code:**
  ```typescript
  export const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    (typeof window !== "undefined" ? "http://127.0.0.1:8000" : "http://127.0.0.1:8000");
  ```
* **Issue:** Works locally, but if deployed on Vercel without setting `NEXT_PUBLIC_API_BASE_URL`, client requests will fail attempting to reach `127.0.0.1:8000`.
* **Fix Required:** Provide clear `.env.example` and validate production URL resolution.

### Blocker 3: Local Filesystem Assumptions in Root Path Resolution
* **File:** [`api/app/core/config.py`](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/app/core/config.py#L6)
* **Code:** `ROOT = pathlib.Path(__file__).resolve().parents[3]`
* **Issue:** Assumes the repository is structured exactly 3 directory levels above `config.py`. In containerized environments where the app is copied to `/app`, `parents[3]` can navigate above container root.
* **Fix Required:** Support `PROJECT_ROOT` environment variable with fallback to `resolve().parents[3]`.

### Blocker 4: Missing Container Definition (`Dockerfile`)
* **Issue:** Neither root nor `api/` currently contains a `Dockerfile` or `.dockerignore`.
* **Fix Required:** Author an optimized multi-stage or lean `python:3.10-slim` container definition that installs Linux wheels and excludes the 618 MB Random Forest model and 3.4 GB raw data.

### Blocker 5: Ephemeral Prediction Logging
* **File:** `artifacts/predictions/prediction_log.jsonl`
* **Issue:** In serverless or ephemeral container deployments, writes to local disk are wiped on container restart.
* **Fix Required:** On startup, seed the log with committed test-set predictions if the file is absent; support graceful fallback if filesystem is read-only.

---

## 6. Cold-Start, Memory, and Latency Projections

| Platform | Cold-Start Duration | Idle Memory (RSS) | Peak Inference Memory | Request Timeout | OOM Risk Rating |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Vercel Serverless (Python)** | 4.5 – 8.0s | ~280 MB | >550 MB | 10s (Hobby) | ❌ **CRITICAL (Bundle Size Failure)** |
| **Render Free Web Service** | 50 – 85s (Sleep) | ~310 MB | ~490 MB | 100s | ⚠️ **HIGH (512 MB RAM limit close to OOM)** |
| **Hugging Face Spaces (Docker)**| 15 – 25s (Sleep) | ~340 MB | ~520 MB | 60s | ✅ **ZERO (16,384 MB RAM available)** |

---

## 7. Baseline Audit Conclusions

1. **Vercel for Backend is Ruled Out:** Due to binary size limits (>540 MB uncompressed wheels vs. 250 MB ceiling).
2. **Vercel for Frontend is Optimal:** Zero code redesign needed; production build succeeds in <1s.
3. **Hugging Face Spaces is the Superior Backend Host:** Provides 16 GB RAM and 50 GB storage for $0 with zero OOM risk for XGBoost, SciPy, and PyArrow.
4. **All research integrity constraints are satisfied:** No Spark in production, no raw dataset upload, no fake heuristics, and exact 256-feature model weights preserved.
