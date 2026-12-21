<div align="center">

![CreditLens — Loan Default Prediction Using Big Data Analytics](header.svg)

</div>

# CreditLens — Loan Default Prediction Using Big Data Analytics

**Status:** Local research prototype & interactive dashboard (Phases 0–11 frozen research artifacts; dashboard remediation Milestones 0–8 complete). **Not** a publicly deployed production lending service, **not** an automated loan approval system, and **not** fairness-certified.

---

## 1. Project Purpose & Research Scope

CreditLens studies interpretable credit default risk scoring on the **Kaggle Home Credit Default Risk** relational dataset using an offline **Apache Spark (`local[*]`)** Bronze → Silver → Gold ETL pipeline, gradient-boosted trees, out-of-fold isotonic probability calibration, TreeSHAP explanations, cost-sensitive threshold analysis, and an exploratory subgroup audit.

What this repository **deliberately does not claim**:
- Distributed multi-node Spark cluster execution (ETL runs on a single machine using `local[*]`).
- Public cloud production deployment (Docker image tested locally only; FastAPI + Next.js run locally).
- Automated credit decisions, regulatory compliance, or certified fairness / bias elimination.
- Real-world lender dollar losses or profits (cost ratios `5:1`, `10:1`, `20:1` are assumed analytical scenarios).
- An untouched blind test set (the test partition was evaluated during Phases 7–8 and is always labelled **Test — Historical Access**).

---

## 2. Dataset & Big Data Pipeline (Offline ETL Only)

- **Source:** Kaggle Home Credit Default Risk (8 raw CSV tables, **58,489,893** rows, **2.68 GB** / 2.50 GiB on disk — local only, **not redistributed in Git**).
- **Supervised Population:** `307,511` labelled applicants (`24,825` defaults, `8.07%` default rate). Disjoint splits (`data/splits/*.parquet`):
  - **Train:** `215,257` (`17,377` defaults, 70%)
  - **Validation:** `46,127` (`3,724` defaults, 15%)
  - **Test (Historical Access):** `46,127` (`3,724` defaults, 15%)
- **Spark Engine:** Apache Spark `3.5.x` (`requirements.lock.txt` pins `pyspark==3.5.9`), configured with `master: local[*]`, `driver_memory: 8g`, `shuffle_partitions: 32`, AQE enabled (`configs/spark.yaml`). Spark is **never** imported or executed inside the FastAPI server.
- **Architecture (Aggregate-First, Join-Second):**
  - **Bronze:** 8 tables ingested CSV → Parquet with explicit schemas (`797.47 MiB`).
  - **Silver:** 22 cleaning rules / sentinel flags (`365243`, `XNA` → NULL + flags), `804.39 MiB`.
  - **Gold:** `groupBy(SK_ID_CURR)` aggregation before left-joining to the application spine; `reports/gold/join_audit.json` confirms `0` row explosion across all 10 joins.
- **Model Feature Space:** **256** engineered features (**240** numeric + **16** categorical) reconciled in `reports/feature_family_reconciliation.csv`: `APP (147)`, `PREV (25)`, `CC (21)`, `BURO (20)`, `INST (16)`, `POS (14)`, `DERIVED (7)`, `BURO_BAL (6)`.

---

## 3. Modeling, Calibration & Explainability

- **Models Evaluated (Test — Historical Access, `reports/model_comparison.csv`):** Logistic Regression, Random Forest, LightGBM, Phase 7 XGBoost Baseline, Tuned XGBoost (`phase8_best_xgboost.joblib`), and Phase 8 Val-Fit Isotonic XGBoost (`phase8_calibrated_model.joblib`).
- **Served Configuration (FastAPI):** Frozen Phase 8 Tuned XGBoost (`256` features, `max_depth=3`, `lr=0.1`, `n_estimators=500`, `seed=42`) + **Phase 11 5-Fold Stratified OOF Isotonic Calibrator** (`phase11_independent_calibrator.joblib`, fitted strictly on the `215,257` training rows with `0` validation / `0` test rows accessed; `artifacts/models/phase11_calibration_metadata.json`).

### Key Metrics — Kept Strictly Separate by Split & Calibrator

| Configuration | Split | Source | ROC-AUC | PR-AUC | Brier | Log Loss | ECE |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Served)* | **Validation** (`N=46,127`) | `subgroup_analysis.csv` / `frozen_model_rescoring.json` | `0.790945` | `0.285314` | `0.065424` | `0.235339` | `0.004168` |
| Tuned XGBoost *(Uncalibrated)* | **Test (Historical)** (`N=46,127`) | `model_comparison.csv` | `0.789754` | `0.279038` | `0.065953` | `0.236690` | `0.003879` |
| Tuned XGBoost + Phase 8 Val-Fit Isotonic *(Legacy)* | **Test (Historical)** (`N=46,127`) | `model_comparison.csv` | `0.788284`* | `0.269181`* | `0.066068` | `0.238657` | `0.004524`* |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Re-scored)* | **Test (Historical)** (`N=46,127`) | `frozen_model_rescoring.json` | `0.789643` | `0.273424` | `0.065942` | `0.236661` | `0.002410` |

*\*Step-function tie handling on re-scoring yields `0.788386 / 0.271461 / 0.004398` (Brier, log loss, and confusion counts identical — see `D12` in `reports/implementation/M8_DISCREPANCY_MATRIX.md`).*

- **Explainability (SHAP):** `shap.TreeExplainer` over the frozen 256-feature XGBoost model (margin log-odds). Full test-split matrix stored in `artifacts/explainability/test_split_shap_values.parquet` (`46,127 × 256`). Attribution is **not** causation and **not** legally certified adverse-action codes.
- **Decision & Cost Analysis (`E4`):** Assumed FN:FP cost scenarios `5:1` (`τ*=0.16`), `10:1` (`τ*=0.09`), `20:1` (`τ*=0.06`) over `99` precomputed thresholds on Validation (`reports/decision_threshold_analysis.csv` — uses **uncalibrated** tuned XGBoost validation probabilities; see `D13`).
- **Exploratory Subgroup Audit (`E7`):** Validation split (`N=46,127`, served Phase 11 OOF calibrator) across `CODE_GENDER` (including `Unknown / Missing`, `N=1`, single-class undefined) and `Age Band` (`-DAYS_BIRTH / 365.25`) with 1,000 paired percentile bootstrap CIs (`seed=42`). **Important:** `CODE_GENDER` (#2 global SHAP) and `DAYS_BIRTH` are **active model inputs** — this is **not** a fairness certification.
- **Unresolved Discrepancy:** `reports/experiment_registry.csv` (`E7_Subgroup_Audit_Validation`) records `ROC-AUC 0.7915 / PR-AUC 0.2831 / Brier 0.0658`, which cannot be reproduced from the three tuned validation prediction vectors (`0.791118`, `0.792719`, `0.790945`). Both `0.7909` and `0.7915` are retained visibly without silent replacement.

---

## 4. Application Architecture (Local Prototype)

- **Backend (`api/`):** FastAPI + Uvicorn (Python 3.11), serving frozen `.joblib`/Parquet/CSV/JSON artifacts with SHA-256 startup verification. Local prediction logs are appended to `artifacts/predictions/prediction_log.jsonl` (ephemeral local file — not a durable production database).
- **Frontend (`frontend/`):** Next.js 16 App Router + TypeScript + Tailwind CSS + Plotly.js.

### Dashboard Routes (13 Active Pages)
| Group | Routes |
| :--- | :--- |
| **Core** | `/` (Dashboard), `/check-risk`, `/understand-results`, `/model-performance`, `/decision-analysis`, `/data-pipeline`, `/research-insights`, `/experiments`, `/fairness-audit` |
| **Evidence & Audit** | `/prediction-history`, `/feature-dictionary`, `/model-card`, `/calibration` |
| **Project Info** | `/about` |

### Key FastAPI Endpoints
- Health & Overview: `GET /api/health`, `GET /api/health/ready`, `GET /api/project/overview`
- Inference & SHAP: `GET /api/applicants/{sk_id_curr}/score`, `POST /api/applicants/predict-risk` *(explicitly tagged `ILLUSTRATIVE_ESTIMATE` — 6-input heuristic, not XGBoost)*, `GET /api/applicants/example`
- Research & Model Artifacts: `GET /api/research/metrics`, `GET /api/research/decision-curves`, `GET /api/research/experiments`, `GET /api/research/subgroups`, `GET /api/model/curves`, `GET /api/model/card`, `GET /api/model/calibration-bins`
- Data & Audit Logs: `GET /api/data/pipeline-metrics`, `GET /api/data/dictionary`, `GET /api/predictions/history`

---

## 5. Local Setup & Verification

### 1. Environment Check
```bash
venv\Scripts\python scripts\verify_env.py
```

### 2. Start Backend (FastAPI on `127.0.0.1:8000`)
```bash
venv\Scripts\python -m uvicorn api.app.main:app --host 127.0.0.1 --port 8000
```

### 3. Start Frontend (Next.js on `http://localhost:3000`)
```bash
npm --prefix frontend run build
npm --prefix frontend start
```
Configure `NEXT_PUBLIC_API_BASE_URL` (defaults to `http://127.0.0.1:8000` locally; see `.env.example`).

### 4. Tests
```bash
venv\Scripts\python -m pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q
npm --prefix frontend run lint
frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit
```
*(Full historical Phase 11 test log `reports/phase11_final_pytest.txt` records `169 passed, 16 warnings`.)*

---

## 6. Known Limitations & Documentation References
- **Historical Data & Drift:** 2018-era benchmark dataset; does not reflect contemporary credit regimes, macroeconomics, or local lending laws.
- **No Production DB / Auth:** Prediction history uses a local JSONL file (`prediction_log.jsonl`) combining genuine model calls, illustrative heuristic estimates, and 10 legacy seeded demo rows — tagged separately with strict provenance labels.
- **Security Advisory Note:** Frontend currently pins `next@16.4.4`; security upgrade evaluation is tracked separately in a clean Git worktree.
- **Key M8 Reconciliation Reports:**
  - `reports/implementation/M8_DISCREPANCY_MATRIX.md`
  - `reports/implementation/M8_REPORT_TRACEABILITY.md`
  - `reports/implementation/M8_RECONCILIATION_REPORT.md`
  - `reports/implementation/IMPLEMENTATION_PROGRESS.md`
