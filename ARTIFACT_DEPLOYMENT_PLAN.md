# CreditLens — Artifact & Model Deployment Strategy Plan

**Project:** CreditLens — Loan Default Prediction Using Big Data Analytics  
**Date:** March 2026  
**Focus:** Secure, Immutable Packaging of Machine Learning Models, Explainability Matrices, and Feature Stores

---

## 1. Artifact Strategy Evaluation

We evaluated three potential architectural strategies for delivering model and data artifacts to the production backend:

### Strategy 1: Baked Direct Inside Container Image (RECOMMENDED)
* **Mechanism:** Model weights, preprocessors, SHAP matrices, and gold feature tables are packaged directly inside the Docker image during the build stage.
* **Size:**
  * Mandatory ML models + preprocessor: **1.24 MB**
  * SHAP test matrix + metadata: **34.8 MB**
  * Gold feature Parquet (for applicant scoring by ID): **142.5 MB**
  * Dashboard precomputed caches + reports: **< 1 MB**
  * Total added to image: **~179 MB**
* **Advantages:**
  * **Zero startup latency penalty:** No downloading from S3/GCS/HF Hub on container boot.
  * **Atomic reproducibility:** The container image is completely immutable and self-sufficient.
  * **Zero external credential risk:** Does not require AWS S3 access keys or cloud storage secrets in runtime environment.
  * **Zero bandwidth cost:** Fully self-contained within Hugging Face Spaces free 50 GB storage tier.
* **Drawbacks:** Slightly larger image build time (~15 seconds longer during initial push).

### Strategy 2: Dynamic Download from External Object Storage at Startup
* **Mechanism:** The backend container starts empty and downloads models from an S3 bucket or Hugging Face Model Hub during the lifespan startup event.
* **Advantages:** Smaller base Docker image.
* **Drawbacks:**
  * Adds 8–15 seconds to cold-start time while downloading 180 MB of weights over the network.
  * Introduces failure points: If network blips or rate limits occur, the API fails to boot.
  * Requires managing cloud storage API credentials and permissions.

### Strategy 3: Mounted Persistent Volume
* **Mechanism:** Mounting a persistent block volume (e.g. AWS EBS, Fly Volume, HF Persistent Storage).
* **Drawbacks:** Paid-only on most cloud providers ($5/mo on HF Spaces, $1.50/mo on Fly.io); violates the strict zero-cost student requirement.

### Final Strategy Decision: **Strategy 1 (Containerized Immutable Packaging)**
All mandatory model artifacts and gold feature Parquet files will be bundled directly into the production Docker image.

---

## 2. Mandatory Production Artifact Inventory & SHA256 Verification

Every production model artifact is verified via cryptographic SHA256 checksums to ensure zero corruption or tampering between local research and remote deployment:

| Artifact Name | Exact Relative Path | Size | SHA256 Hash | Role in Production |
| :--- | :--- | :---: | :--- | :--- |
| **XGBoost Tuned Model** | `artifacts/models/phase8_best_xgboost.joblib` | 590,178 B | `8EF900B09EEF7B099F15218A953284967D03D5A33020198BD173C823CADB4BA0` | Frozen base classifier |
| **Isotonic Calibrator** | `artifacts/models/phase11_independent_calibrator.joblib` | 640,256 B | `7A8EC3A8CCD164EEF5507F8176B5C977440A03155E0F9478443A77D709E8F05A` | Probability calibration |
| **Tree Preprocessor** | `artifacts/models/tree_preprocessor.joblib` | 6,239 B | `DEB7836EDF45CA57E4346572951023196A731FBEF4D707EEFC0DFE98FAC1FC3D` | Categorical ordinal encoding |
| **Calibration Metadata** | `artifacts/models/phase11_calibration_metadata.json` | 1,613 B | `A0621419E92348B47E2EF5293A1BCF7FD902C5A1CF9080BDC9B08F913D9CE4D4` | Model governance metadata |
| **Model Card** | `artifacts/models/model_card.json` | 10,740 B | Verified | Model transparency & specs |
| **Test SHAP Matrix** | `artifacts/explainability/test_split_shap_values.parquet`| 34,814,400 B | Verified | Exact TreeSHAP waterfall lookups |
| **Global SHAP Rank** | `artifacts/explainability/shap_global_importance.csv` | 10,868 B | Verified | Global risk factor ranking |
| **Gold Feature Table** | `data/model_input/model_input.parquet` | 149,417,296 B | Verified | Real applicant scoring by ID |
| **Test Split Indices** | `data/splits/test_indices.parquet` | 275,726 B | Verified | Test partition identification |

---

## 3. Strict Exclusion Rules (`.dockerignore`)

To keep the container deployment lean, fast, and compliant with user constraint #1 (never upload the 3.4 GB raw dataset), the following patterns are strictly excluded via `.dockerignore`:

```dockerignore
# Exclude raw Home Credit dataset (3.4 GB)
data/bronze/
data/silver/

# Exclude non-deployed heavy baseline models (618 MB)
artifacts/models/random_forest.joblib

# Exclude development environments & temporary caches
venv/
.venv/
__pycache__/
*.pyc
.pytest_cache/
.coverage
htmlcov/

# Exclude node_modules and frontend build (hosted separately on Vercel)
frontend/
node_modules/
.next/

# Exclude notebooks and checkpoint files
notebooks/
.ipynb_checkpoints/
*.ipynb
```

**Net Space Reduction:** Excludes **~4.75 GB** of raw data, local virtual environments, and unused baseline models from the deployment bundle.

---

## 4. Startup Verification & Fail-Safe Protocol

During application startup (`lifespan` in `api/app/main.py`), the backend automatically validates:
1. Existence of `phase8_best_xgboost.joblib`, `phase11_independent_calibrator.joblib`, and `tree_preprocessor.joblib`.
2. Exact feature schema match: verifies `len(engine.feature_names) == 256` and `len(engine.categorical_columns) == 16`.
3. If any mandatory model file is missing or corrupted, the server logs a critical error and enters a safe diagnostic mode rather than silently returning mock predictions.
