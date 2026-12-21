# CreditLens — Milestone 8 Report-to-Source Traceability Table

**Date:** 2026-12-20  
**Purpose:** Maps each major report, artifact, and dashboard section directly to its canonical source file, evaluation split, model/calibrator, and M8 audit status.

| Report / Document | Key Artifact(s) Backing Claims | Split / Population | Model / Calibrator | M8 Status & Action |
| :--- | :--- | :--- | :--- | :--- |
| `README.md` | `configs/spark.yaml`, `reports/bronze/ingestion_summary.json`, `reports/gold/join_audit.json`, `reports/feature_family_reconciliation.csv`, `reports/split_report.json`, `api/`, `frontend/` | Multiple (explicitly separated) | Documented per section | **UPDATED in M8** (replaced stale Phase 0 / Streamlit content; added local-only prototype & non-certification disclosures). |
| `artifacts/models/model_card.json` & `models/model_card.json` (mirrored identical copies) | `phase8_best_xgboost.joblib`, `phase11_independent_calibrator.joblib`, `phase11_calibration_metadata.json`, `model_comparison.csv`, `subgroup_analysis.csv`, `frozen_model_rescoring.json`, `e5_shap_stability.csv` | Separated: Train (`215,257`), Val (`46,127`), Test Historical (`46,127`) | Separated: Uncalibrated, Phase 8 Val-Fit Legacy, Phase 11 OOF Served | **UPDATED in M8** (D5, D6, E7, D6-SF reconciled; legacy/unresolved data archived verbatim, zero silent deletion). |
| `reports/phase11_final_report.md` | `phase11_final_pytest.txt`, `model_comparison.csv`, `subgroup_analysis.csv`, `frozen_model_rescoring.json`, `e5_shap_stability.csv` | Val (`46,127`) & Test Historical (`46,127`) | Phase 8 Val-Fit & Phase 11 OOF | **M8 Errata block added** covering D2 (§12.1), D3 (§13), D7 (`165`→`169`), and D6-SF (line 454); original tables preserved below for provenance. |
| `reports/frozen_test_evaluation.md` | `reports/model_comparison.csv`, `frozen_model_rescoring.json` | Test Historical (`46,127`) | Phase 7 baselines, Tuned XGBoost, Phase 8 Val-Fit Isotonic | **M8 Errata / inline correction** for D4 (`ECE 0.0022` → `0.004524` locked CSV / `0.004398` re-scored) + explicit Phase 8 Val-Fit label on §3 risk bands. |
| `reports/shap_report.md` | `reports/shap_global_importance.csv`, `reports/shap_stability.csv`, `reports/shap_subgroup_comparison.csv` | Validation (`n=5,000` sample) | Uncalibrated tuned XGBoost (`phase8_best_xgboost.joblib`) | **M8 Errata note added** under §3 Core Drivers (D8 prose vs CSV Top-5 mismatch). |
| `reports/subgroup_analysis.md` / `.csv` | `src/evaluation/subgroup.py`, `paper/final/repro/subgroup_flag_rates_validation.json` | Validation (`46,127`) | Served Phase 11 OOF Isotonic | **UNCHANGED** — canonical E7 subgroup artifact (`0.7909`, `ECE 0.004168`); exact match to `frozen_model_rescoring.json`. |
| `reports/ablation_analysis.md` / `ablation_results.csv` | `reports/ablation_results.csv` | Validation (`46,127`) | Uncalibrated XGBoost (seed 42, 13 configs) | **UNCHANGED** — verified against `/experiments` API. |
| `reports/decision_analysis.md` / `decision_threshold_analysis.csv` / `cost_analysis.csv` | `reports/decision_threshold_analysis.csv`, `reports/cost_analysis.csv` | Validation (`46,127`) | **Uncalibrated** tuned XGBoost (`TP=1,743, FP=4,459` at `τ=0.16`) — see **D13** | **UNCHANGED CSV** — D13 discrepancy explicitly recorded in M8 matrix & README (assumed FN:FP ratios, not real lender costs). |
| `reports/shap_stability_analysis.md` / `e5_shap_stability.csv` | `reports/e5_shap_stability.csv` | 5K panel × 15 retrains (Train/Val) | Standard & SMOTE XGBoost (uncalibrated) | **UNCHANGED** — retention diagonals agree everywhere (D9 noted). |
| `reports/experiment_registry.csv` | `scripts/run_experiments.py` | **No split column** (family-inferred `*`) | Mixed (E1, E3, E4, E5, E7, EVAL) | **UNCHANGED** — 32 rows (`COMPLETED`); E7 row `0.7915` remains **UNRESOLVED** (see E7-C). |
| `reports/model_comparison.csv` | `src/evaluation/` Phase 7–8 locked run | Test Historical (`46,127`) | Phase 7 baselines, Tuned XGBoost, Phase 8 Val-Fit Isotonic | **UNCHANGED** — frozen canonical test CSV. |
| `reports/calibration_comparison.csv` | Phase 8 calibration comparison | Validation (`46,127`, **in-sample** for Isotonic!) | Uncalibrated, Platt, Phase 8 Val-Fit Isotonic | **UNCHANGED** — archived comparison (`0.792769` matches old `model_card.json` E7). |
| `reports/phase10_final_report.md` | `requirements.lock.txt` (`pyspark==3.5.9`) | Phase 10 experiments | E1, E3, E4 | **UNCHANGED** — D11 PySpark patch version (`3.5.3` vs `3.5.9`) noted in M8 matrix & README. |
| `reports/silver/cleaning_summary.json` / `.md` | `src/preprocessing/silver.py` | Silver (`58,489,893` rows) | N/A (ETL) | **UNCHANGED** — D10 duplicate-grain wording difference noted; 22 cleaning rules verified. |
| `PAPER_SUBMISSION_NOTES.md` (`paper/final/`) | `paper/final/repro/*` | Val & Test Historical (`46,127`) | All frozen artifacts | **UNCHANGED** — M9 will handle journal/author/submission checklist. |
| `presentation/review3/REVIEW3_CONTENT_AUDIT.md` | All project artifacts | Audited 2026-11-12 | Reference baseline for D1–D18 | **UNCHANGED** — source baseline preserved verbatim. |

## Verification of Frozen Research Artifacts (Not Modified in M8)
- `artifacts/models/phase8_best_xgboost.joblib` — untouched
- `artifacts/models/phase8_calibrated_model.joblib` — untouched
- `artifacts/models/phase11_independent_calibrator.joblib` — untouched
- `artifacts/models/tree_preprocessor.joblib` — untouched
- `artifacts/explainability/test_split_shap_values.parquet` — untouched
- `data/splits/*.parquet` — untouched
- `reports/*.csv` — untouched
- `artifacts/predictions/prediction_log.jsonl` — untouched
