# CreditLens — Implementation Baseline Audit (Milestone 0)

**Generated:** 2026-12-20  
**Scope:** Milestone 0 — Read-only baseline audit before any implementation changes.  
**Git Branch:** `develop` (tracking `origin/develop`)  
**HEAD Commit:** `31da2fc` (`style(frontend): refine dashboard typography, spacing, and harmonic color accents`)  
**Frozen Research Tag:** `v0.9-research` (`719362c`)  
**Other Tags:** `v0.1-environment`, `phase-7-baseline`, `phase-8-model-optimization`, `phase-9-explainability`

---

## 1. Repository Health & Git State

### 1.1 Working Tree (Preserved — Zero Modifications Made in Milestone 0)
- **Modified (7 files — prior local deployment-prep work):**
  - `.gitignore`
  - `api/app/core/config.py`
  - `api/app/routes/health.py`
  - `api/app/services/model_service.py`
  - `api/app/services/prediction_service.py`
  - `frontend/lib/api.ts`
  - `src/inference/engine.py`
- **Untracked (deployment prep, model/data whitelisting, academic deliverables):**
  - Deployment files: `.dockerignore`, `.env.example`, `Dockerfile`, `api/requirements-production.txt`, `ARTIFACT_DEPLOYMENT_PLAN.md`, `DEPLOYMENT_AUDIT.md`, `DEPLOYMENT_IMPLEMENTATION_REPORT.md`, `DEPLOYMENT_RUNBOOK.md`, `DEPLOYMENT_TEST_REPORT.md`, `HOSTING_COMPARISON.md`
  - Whitelisted artifacts now visible after `.gitignore` update: `artifacts/explainability/e5_panel_metadata.parquet`, `artifacts/explainability/test_split_shap_values.parquet`, `artifacts/models/phase11_independent_calibrator.joblib`, `artifacts/models/phase8_best_xgboost.joblib`, `artifacts/models/tree_preprocessor.joblib`, `data/model_input/`, `data/model_input_test/`, `data/splits/`
  - Academic folders: `paper/`, `presentation/`, `report/`

> **Note:** No `git reset`, `git clean`, branch switch, commit, or push was performed. All uncommitted work is preserved intact.

---

## 2. Baseline Verification Results (Executed 2026-12-20)

| Check | Command | Result | Status |
| :--- | :--- | :--- | :---: |
| **Backend API pytest** | `venv\Scripts\python -m pytest tests/test_api_endpoints.py -q` | `28 passed, 1 warning in 28.34s` (`StarletteDeprecationWarning` on `httpx`/`TestClient`) | PASS |
| **Frontend TypeScript** | `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit` | Exit 0, zero type errors | PASS |
| **Frontend ESLint** | `npm --prefix frontend run lint` | Exit 0, zero errors/warnings | PASS |
| **Historical full suite** | `reports/phase11_final_pytest.txt` (saved output, not re-run) | `169 passed, 16 warnings in 545.37s` | SAVED |

*(Note: `next build` was not re-run in Milestone 0 to avoid touching build caches unnecessarily; it will be executed after Milestone 1 edits.)*

---

## 3. Existing Frontend Routes (`frontend/app/`)

| Route | File | Current Status | Notes |
| :--- | :--- | :---: | :--- |
| `/` | `frontend/app/page.tsx` | Partial / **P0** | API-backed KPIs/SHAP/distribution, **but** `DefaultRateProfile.tsx` defaults to fabricated `TIME_TREND` (2020–2024, peak 16.8%); KPI titled `"Model Accuracy"`; fixed takeaway `"Loan amount and age are among the top risk factors"`; `TopRiskFactors.tsx` has hardcoded `BENCHMARK_FACTORS` fallback. |
| `/check-risk` | `frontend/app/check-risk/page.tsx` | Partial / **P0** | 6-input heuristic estimator (disclosed in UI) opens with hardcoded `BENCHMARK_RESULT` (`APP-105781`, 14.2%); ignores `?id=` query param; backend `predict_applicant_risk()` docstring misstates benchmark as verified 256-feature profile. |
| `/understand-results` | `frontend/app/understand-results/page.tsx` | Partial / **P0** | Unconditionally displays `"The model is well-calibrated and provides a reliable probability estimate."` even for `ILLUSTRATIVE_HEURISTIC`; lacks verified `?id=` applicant loader & clear local vs global SHAP separation. |
| `/model-performance` | `frontend/app/model-performance/page.tsx` | Broken / **P0** | All 5 metric cards, ROC curve (`RocCurveCard.tsx`), PR curve (`PrCurveCard.tsx`), calibration curve (`CalibrationCurveCard.tsx`), and comparison table (`ModelComparisonCard.tsx`) are hardcoded; curves are hand-coded 9–10 point SVGs; LightGBM/RF/LR numbers do not match `reports/model_comparison.csv`. |
| `/data-pipeline` | `frontend/app/data-pipeline/page.tsx` | Mock / **P0** | Fully static hardcoded cards: claims **240 features** (actual: **256**), `~ 1.8 GB` (raw CSVs: **2.68 GB / 2.50 GiB**), `99.2%` valid / `0.8%` missing, and distributed processing (actual Spark config: `local[*]`). |
| `/research-insights` | `frontend/app/research-insights/page.tsx` | Partial / **P0** | 5 static tabs (`overview`, `methodology`, `findings`, `limitations`, `future-work`). `ModelComparisonTestCard.tsx` and sibling findings cards display validation scores (`0.7909`/`0.2853`) under test labels and wrong baseline numbers (`0.7881`, `0.7796`, `0.7482`). |
| `/about` | `frontend/app/about/page.tsx` | Outdated / **P0** | `TechStackCard.tsx` lists `Node.js • Express`, `React (Vite)`, `MongoDB` instead of FastAPI, Next.js, Parquet/joblib. `TeamCard.tsx` contains placeholder names (`Ayush Mishra`, `Rohit Sharma`) instead of research paper author (`Tanmay Singh`). |

### Missing Required Routes
- `/decision-analysis` — Decision & Cost Intelligence (thresholds 0.01–0.99, cost ratios 5:1 / 10:1 / 20:1, risk bands)
- `/experiments` — Research Experiment Explorer (32 completed runs in `reports/experiment_registry.csv`, E1 ablation, E5 SHAP stability)
- `/fairness-audit` — Subgroup & Fairness Audit (`reports/subgroup_analysis.csv` with 95% bootstrap CIs)
- `/prediction-history` — Full searchable Prediction History & Audit Trail (`artifacts/predictions/prediction_log.jsonl`)
- `/feature-dictionary` (or dedicated tab inside `/data-pipeline`) — Searchable 256-feature dictionary (`reports/feature_family_reconciliation.csv`)
- `/model-card` (or dedicated tab inside `/model-performance` / `/research-insights`) — Model Card, Evidence Ledger, and interactive Calibration Explorer

---

## 4. Existing FastAPI Backend Routes (`api/app/routes/`)

| Method & Path | File | Purpose | Notes |
| :--- | :--- | :--- | :--- |
| `GET /` | `api/app/main.py` | Root API index | Working |
| `GET /api/health` | `api/app/routes/health.py` | Liveness probe | Working |
| `GET /api/health/ready` | `api/app/routes/health.py` | Readiness probe (checksums, 256 features) | Working |
| `GET /api/project/overview` | `api/app/routes/project.py` | Dashboard overview (`?profile=age\|credit\|income`) | **Bug:** KPI titled `"Model Accuracy"`, wrong takeaway string, `_recent_view` mislabels old heuristic entries as `GENUINE_MODEL` |
| `GET /api/project/default-rate-profile` | `api/app/routes/project.py` | Banded default rate (`age\|credit\|income`) | Working (real Parquet data) |
| `GET /api/model/metadata` | `api/app/routes/model.py` | Frozen model metadata | Working |
| `GET /api/model/features` | `api/app/routes/model.py` | Model feature list | Working |
| `GET /api/research/metrics` | `api/app/routes/research.py` | Validation, test, benchmarks, subgroups | Working (needs expansion/sibling routes) |
| `POST /api/applicants/predict-risk` | `api/app/routes/applicants.py` | 6-input illustrative heuristic estimator | **Bug:** misleading docstring in `prediction_service.py` |
| `GET /api/applicants/example` | `api/app/routes/applicants.py` | Example heuristic payload | Working |
| `GET /api/applicants/search` | `api/app/routes/applicants.py` | `SK_ID_CURR` prefix search | Working |
| `GET /api/applicants/sample` | `api/app/routes/applicants.py` | Sample applicant IDs | Working |
| `GET /api/applicants/{sk_id_curr}/score` | `api/app/routes/applicants.py` | Real 256-feature XGBoost + OOF isotonic + TreeSHAP lookup | **Bug:** `_get_genuine_shap_factors` uses relative path `pathlib.Path("artifacts/explainability/test_split_shap_values.parquet")` instead of `SHAP_TEST_VALUES_PATH` |
| `GET /api/predictions/recent` | `api/app/routes/predictions.py` | Recent prediction log entries | **Bug:** same `_recent_view` misclassification + legacy `score_sample()` hardcoded seed function still exists in `prediction_service.py` |
| `GET /api/predictions/stats` | `api/app/routes/predictions.py` | Prediction log summary stats | Working |

### New Backend Endpoints Required (Stage 3 / Milestones 2, 4–7)
1. `GET /api/research/decision-curves` — reads `reports/decision_threshold_analysis.csv` (297 rows: 5:1, 10:1, 20:1) & `reports/cost_analysis.csv` (91 rows: 1:1, 1:2, 1:5, 1:10) & risk-band monotonicity
2. `GET /api/research/experiments` — reads `reports/experiment_registry.csv` (32 rows), `reports/ablation_results.csv` (13 rows), `reports/e5_shap_stability.csv` (2 rows)
3. `GET /api/research/subgroups` — reads `reports/subgroup_analysis.csv` (8 rows including 95% CIs, NA audit note for `Unknown / Missing` N=1)
4. `GET /api/data/pipeline-metrics` — reads `reports/bronze/ingestion_summary.json`, `reports/silver/cleaning_summary.json`, `reports/gold/join_audit.json`, `reports/gold/summary.md`, `configs/spark.yaml`
5. `GET /api/data/dictionary` — reads `reports/feature_family_reconciliation.csv` (256 rows) + `artifacts/preprocessing/numeric_features.txt` / `categorical_features.txt` + `api/app/core/feature_labels.py`
6. `GET /api/predictions/history` — paginated, filterable reader for `artifacts/predictions/prediction_log.jsonl`
7. `GET /api/model/card` — serves `artifacts/models/model_card.json` (after Milestone 8 reconciliation) + evidence ledger source metadata
8. `GET /api/model/calibration-bins` — serves real calibration curve points from verified frozen-model curve artifacts (e.g. `paper/final/repro/frozen_model_curves.json` or `reports/calibration_results.csv`) — **no invented curve points**

---

## 5. Verified Artifact Inventory (Measured Directly in Milestone 0)

| Artifact / Asset | Measured Fact |
| :--- | :--- |
| **Raw CSV dataset (`dataset/`)** | `2,684,261,617` bytes (`2.68 GB` / `2.50 GiB`) across 8 Home Credit tables |
| **Bronze ingestion (`reports/bronze/ingestion_summary.json`)** | `58,489,893` total rows, `797.47 MB` Parquet, 8 tables, `all_passed: true` |
| **Silver cleaning (`reports/silver/cleaning_summary.json`)** | `58,489,893` total rows, `804.39 MB` Parquet, 22 transformations, `47.1s`, `all_passed: true` |
| **Gold aggregation (`reports/gold/join_audit.json`, `summary.md`)** | Train spine `307,511` rows / `241` cols (`118.66 MB`); Test spine `48,744` rows / `240` cols (`24.59 MB`); `0` row increase across all 10 joins; `52.23s` |
| **Phase 5 Model Input (`data/model_input/`, `model_input_test/`)** | `model_input.parquet`: `141.39 MB`; `model_input_test.parquet`: `28.66 MB` |
| **Spark config (`configs/spark.yaml`)** | `master: local[*]`, `driver_memory: 8g`, `shuffle_partitions: 32`, `adaptive_enabled: true` (local laptop, NOT distributed cluster) |
| **Feature reconciliation (`reports/feature_family_reconciliation.csv`)** | **256 features** — `APP: 147`, `PREV: 25`, `CC: 21`, `BURO: 20`, `INST: 16`, `POS: 14`, `DERIVED: 7`, `BURO_BAL: 6` |
| **Experiment registry (`reports/experiment_registry.csv`)** | **32 completed experiments** (33 lines including header — earlier audit prose counted the header as a 33rd run) |
| **Decision threshold analysis (`reports/decision_threshold_analysis.csv`)** | `297` rows (`0.01..0.99` × `5:1`, `10:1`, `20:1`) |
| **Cost analysis (`reports/cost_analysis.csv`)** | `91` rows (`0.05..0.95`, ratios `1:1`, `1:2`, `1:5`, `1:10`) |
| **Ablation (`reports/ablation_results.csv`)** | `13` rows (6 incremental, 1 full, 6 leave-one-group-out) |
| **Subgroup audit (`reports/subgroup_analysis.csv`)** | `8` rows (**Validation split N=46,127**, Overall ROC-AUC `0.7909`; Female `N=30,268` ROC-AUC `0.7965`; Male `N=15,858` ROC-AUC `0.7763`; Unknown `N=1`; 4 age bands) |
| **SHAP stability (`reports/e5_shap_stability.csv`)** | Standard XGBoost: `mean_kendall_tau=0.7182`, `top10_overlap=0.8629`; SMOTE XGBoost: `mean_kendall_tau=0.4845`, `top10_overlap=0.4533` |
| **Prediction log (`artifacts/predictions/prediction_log.jsonl`)** | `199` lines: `check_risk=130` (all `sk_id_curr=null`), `search=59`, `sample=10`; `model_version` string says XGBoost on **150** entries (so **81 heuristic + 10 sample entries are mislabelled**) |
| **Frozen model & SHAP files** | `phase8_best_xgboost.joblib` (`590,178 B`), `phase11_independent_calibrator.joblib` (`640,256 B`), `tree_preprocessor.joblib` (`6,239 B`), `test_split_shap_values.parquet` (`34,814,400 B`), `random_forest.joblib` (`618,362,153 B`, excluded from Docker) |
| **Paper repro assets (`paper/final/repro/`)** | `frozen_model_curves.json` (`172 KB`), `frozen_model_rescoring.json` (`39 KB`), `shap_test_split_summary.json` (`222 KB`), `subgroup_flag_rates_validation.json`, plus verification scripts |

---

## 6. Confirmed Data & Artifact Discrepancies

1. **Experiment count off-by-one:** `experiment_registry.csv` has **32** data rows (`COMPLETED: 32`), not 33 (header line was counted in earlier audits).
2. **Prior audit prose inaccuracies (superseded by actual CSVs):**
   - Earlier audit prose wrote Female `N=30,064 / 0.7915` and Male `N=16,063 / 0.7766`; actual `reports/subgroup_analysis.csv` has Female `N=30,268 / 0.7965` and Male `N=15,858 / 0.7763` (validation split).
   - Earlier feasibility audit prose wrote E5 Kendall's $\tau > 0.88$; actual `reports/e5_shap_stability.csv` has `0.7182` (Standard XGBoost) and `0.4845` (SMOTE).
3. **`prediction_log.jsonl` mislabelling (P0):** 81 historical `check_risk` heuristic entries and 10 `sample` entries carry the XGBoost model version string, and `_recent_view()` classifies any row containing `"XGBoost"` in `model_version` as `GENUINE_MODEL`.
4. **Validation vs Test & Phase 8 vs Phase 11 calibrator reconciliation:**
   - **Validation (`subgroup_analysis.csv`, Overall, N=46,127):** ROC-AUC `0.7909`, PR-AUC `0.2853`, Brier `0.065424`, ECE `0.004168`.
   - **Test — Phase 8 validation-fitted calibrator (`model_comparison.csv`, N=46,127, historical access):** ROC-AUC `0.788284`, PR-AUC `0.269181`, Brier `0.066068`, Log Loss `0.238657`, ECE `0.004524`.
   - **Test — Tuned XGBoost uncalibrated (`model_comparison.csv`):** ROC-AUC `0.789754`, PR-AUC `0.279038`, Brier `0.065953`, Log Loss `0.23669`, ECE `0.003879`.
   - **Test — Phase 11 OOF calibrator (re-scored in `PAPER_SUBMISSION_NOTES.md` / `paper/final/repro/frozen_model_rescoring.json`):** ROC-AUC `0.7896`, PR-AUC `0.2734`, Brier `0.06594`, Log Loss `0.2367`, ECE `0.0024`.
5. **Model Card (`artifacts/models/model_card.json`) & `models/model_card.json`:**
   - `final_test_evaluation` mixes uncalibrated tuned metrics (`0.789754` / `0.279038` / `0.065953` / `0.003879`) with Phase 8 calibrated threshold metrics (`recall_at_016: 0.431257`, `precision_at_016: 0.273688`).
   - `subgroup_audit_findings_e7` contains in-sample validation-fitted calibrator metrics (`roc_auc: 0.7928`, `ece: 0.0`) rather than `subgroup_analysis.csv` (`0.7909`, `0.004168`).
   - `calibration_holdout` cites the old E3 internal 80/20 split alongside the Phase 11 5-fold OOF fitting fields.
6. **Legacy `D2`–`D15` report discrepancies** (documented in `presentation/review3/REVIEW3_MISSING_INFORMATION.md`): `phase11_final_report.md` §12.1 & §13, test count `165` vs `169`, `frozen_test_evaluation.md` ECE prose (`0.0022` vs `0.0045`), `shap_report.md` prose, `README.md` (Phase 0 / Streamlit).
7. **Hardcoded `Header.tsx` fallback:** Line 16 falls back to `"Rahul Sharma"` and `/avatar_rahul.png` when `NEXT_PUBLIC_USER_NAME` is unset.
8. **Relative path bug in `prediction_service.py` line 39:** Uses `pathlib.Path("artifacts/explainability/test_split_shap_values.parquet")` instead of `SHAP_TEST_VALUES_PATH` from `config.py`.

---

## 7. Files That Must NOT Be Modified (Frozen Research Scope)

- `artifacts/models/phase8_best_xgboost.joblib`
- `artifacts/models/phase8_calibrated_model.joblib`
- `artifacts/models/phase11_independent_calibrator.joblib`
- `artifacts/models/phase11_oof_train_predictions.parquet`
- `artifacts/models/tree_preprocessor.joblib`
- `artifacts/models/lightgbm.joblib`, `logistic_regression.joblib`, `random_forest.joblib`, `xgboost.joblib`
- `artifacts/explainability/test_split_shap_values.parquet`, `e5_panel_metadata.parquet`, `shap_global_importance.csv`
- `data/bronze/`, `data/silver/`, `data/gold/`, `data/model_input/`, `data/model_input_test/`, `data/splits/`
- All historical CSV/JSON experiment outputs (`experiment_registry.csv`, `ablation_results.csv`, `model_comparison.csv`, `subgroup_analysis.csv`, `decision_threshold_analysis.csv`, `cost_analysis.csv`, `e5_shap_stability.csv`, `split_report.json`)
- Historical Git tags (`v0.1-environment`, `phase-7-baseline`, `phase-8-model-optimization`, `phase-9-explainability`, `v0.9-research`)
- `src/ingestion/`, `src/preprocessing/`, `src/features/`, `src/ml/`, `src/explainability/`

---

## 8. Recommended Milestone Sequence

1. **Milestone 1 (P0 Frontend Repairs):** Fix `DefaultRateProfile.tsx` (remove fake `TIME_TREND`), `TopRiskFactors.tsx` (remove fake fallback), `data_service.py` (KPI title, takeaway, `_recent_view` heuristic classification), `prediction_service.py` (relative SHAP path, misleading docstring, disable legacy `score_sample` seed writer), `check-risk/page.tsx` (`?id=` handling & heuristic honesty), `understand-results/page.tsx` (conditional reliability takeaway + real `?id=` loader), `Header.tsx` (search click-through + non-personal fallback), `RecentPredictions.tsx` (link routing + accurate badge), `About` (`TechStackCard.tsx`, `TeamCard.tsx`, `DatasetCard.tsx`).
2. **Milestone 2 (Backend Artifact APIs):** Add typed Pydantic schemas and lightweight read-only endpoints for decision curves, experiment registry/ablation/stability, subgroups, pipeline metrics, feature dictionary, paginated prediction history, model card, and real calibration bins.
3. **Milestone 3 (Existing Page Integration):** Replace all hardcoded/synthetic data on `/data-pipeline`, `/model-performance`, and `/research-insights` with live backend API responses and real curve data.
4. **Milestone 4 (`/decision-analysis`):** Interactive threshold slider (`0.01–0.99`), confusion matrix, `5:1` / `10:1` / `20:1` cost comparison, risk-band monotonicity.
5. **Milestone 5 (`/experiments`):** Searchable 32-run registry table, E1 ablation chart, E5 SHAP stability chart.
6. **Milestone 6 (`/fairness-audit`):** Gender & Age subgroup table with 95% bootstrap CIs, prevalence/disparity notes, NA handling.
7. **Milestone 7 (Supporting Views):** `/prediction-history`, searchable Feature Dictionary, Model Card & Evidence Ledger, interactive Calibration Explorer, sidebar nav updates.
8. **Milestone 8 (Documentation Reconciliation):** Update `model_card.json` (transparently preserving history), reconcile `D2`–`D15` notes, update `README.md`.
9. **Milestone 9 (Review 3 & Paper Readiness):** Generate clean human-action checklist; verify `paper/final/repro/` scripts status without modifying frozen outputs.
10. **Milestone 10 (Final QA & Release Readiness):** Full test/lint/typecheck/build/scientific-integrity verification report.
