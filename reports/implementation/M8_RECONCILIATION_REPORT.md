# CreditLens — Milestone 8 Reconciliation Report

**Date:** 2026-12-20  
**Scope:** Research documentation, `model_card.json` (both mirrored copies), `reports/*.md` errata, and root `README.md` reconciled strictly against frozen project artifacts and executable code.

---

## 1. Executive Summary
Milestone 8 audited and reconciled the four headline discrepancy groups (`D5`, `D6`, `E7`, sensitive-feature disclosure) alongside the `D2`–`D15` register items documented in `presentation/review3/REVIEW3_CONTENT_AUDIT.md`. **Zero models were retrained, zero historical CSVs or splits were edited, and zero conflicting historical evidence was deleted.**

### Forensic Findings Resolved
1. **D5 — Calibration Fitting Populations Separated:**
   - `N = 43,052` (`calibration_holdout`) refers strictly to **Experiment E3's in-memory 80/20 stratified training holdout** (`172,205` fit / `43,052` cal; no persisted artifact).
   - `N = 215,257` (`calibration_fitting_method`) refers to the **served Phase 11 5-fold Stratified OOF isotonic calibrator** (`phase11_independent_calibrator.joblib`; 0 validation rows, 0 test rows accessed, verified in `artifacts/models/phase11_calibration_metadata.json`).
   - **Legacy Phase 8 Val-Fit isotonic calibrator** (`phase8_calibrated_model.joblib`) was fitted **in-sample on Validation (`N = 46,127`)** — zero test leakage, but validation ECE (`0.000017` / reported `1.35e-7`) is strictly an in-sample artifact.
2. **D6 — Spliced Test Evaluation Block Unmixed:**
   - Previously, `model_card.json`'s `final_test_evaluation` spliced **uncalibrated** `phase8_best_xgboost.joblib` metrics (`0.789754 / 0.279038 / Brier 0.065953 / ECE 0.003879`) together with **Phase 8 val-fit isotonic** threshold metrics (`recall@0.16 0.431257 / precision@0.16 0.273688`).
   - Reconciled into three separate, unmixed sub-objects:
     1. `uncalibrated_tuned_xgboost` (`0.789754 / 0.279038 / 0.065953 / 0.236690 / 0.003879`, `reports/model_comparison.csv` rows 6–10)
     2. `phase8_val_fit_isotonic_legacy` (`0.788284 / 0.269181 / 0.066068 / 0.238657 / 0.004524`, `recall@0.16 0.431257`, `precision@0.16 0.273688`, `reports/model_comparison.csv` rows 11–13; tie-handling re-score `0.788386 / 0.271461 / 0.004398` disclosed)
     3. `phase11_oof_isotonic_served_rescored` (`0.789643 / 0.273424 / 0.065942 / 0.236661 / 0.002410`, `recall@0.16 0.430451`, `precision@0.16 0.274064`, `paper/final/repro/frozen_model_rescoring.json` — explicitly labelled post-Phase 11 re-scoring, NOT in locked `reports/model_comparison.csv`).
3. **E7 — Subgroup Audit Reconciled (Two Resolved, One Explicitly Unresolved):**
   - `0.7928 / ECE 0.0` (exact `0.792769` in `reports/calibration_comparison.csv`, `0.792719` re-scored) is **proved** to be the **legacy Phase 8 in-sample val-fit calibrator** (`phase8_calibrated_model.joblib`), mistakenly retained in `model_card.json`. Archived verbatim under `legacy_phase8_in_sample_archive`.
   - `0.7909 / ECE 0.004168` (exact `0.790945`, `PR-AUC 0.285314`, `Brier 0.065424`) is **proved** to be the **served Phase 11 OOF calibrator** (`phase11_independent_calibrator.joblib`), matching `reports/subgroup_analysis.csv` and `frozen_model_rescoring.json` to 6 decimals. Promoted as primary `subgroups_evaluated`.
   - **`0.7915 / PR-AUC 0.2831 / Brier 0.0658`** (`E7_Subgroup_Audit_Validation` in `reports/experiment_registry.csv` line 32, commit `4df7298`): **EXPLICITLY UNRESOLVED.** Absent from `reports/experiment_registry.json`, matches none of the three tuned validation prediction vectors (`0.791118`, `0.792719`, `0.790945`), and no script in `scripts/` or `src/` writes `0.7915`. Retained verbatim in `reports/experiment_registry.csv` and flagged in `model_card.json` + UI banners.
4. **Sensitive-Feature Disclosure Corrected:**
   - Both `artifacts/models/model_card.json` and `models/model_card.json` now explicitly disclose `CODE_GENDER` (#2 global SHAP) and `DAYS_BIRTH` as active features in the 256-feature frozen model, link `/fairness-audit`, and state no fairness certification or bias mitigation claim.
   - `reports/phase11_final_report.md` line 454's false exclusion claim is corrected via M8 Errata.
5. **Additional Report Discrepancies Reconciled via Non-Destructive Errata:**
   - `D2` (`phase11_final_report.md` §12.1 vs `model_comparison.csv`)
   - `D3` (`phase11_final_report.md` §13 risk-band counts summing to `3,518` defaults vs verified `33,390 / 9,246 / 3,491` summing to `3,724`)
   - `D4` (`frozen_test_evaluation.md` insight 3 `ECE 0.0022` → `0.004524` locked CSV)
   - `D7` (`phase11_final_report.md` `165` → `169 passed` verified in `reports/phase11_final_pytest.txt`)
   - `D8` (`shap_report.md` Core Drivers prose vs its own Top-5 CSV table)
   - `D11` (PySpark `3.5.3` report prose vs `pyspark==3.5.9` in `requirements.lock.txt`)
   - `D13` (`decision_threshold_analysis.csv` uses **uncalibrated** tuned XGBoost validation probabilities, verified by exact `TP=1,743, FP=4,459` match)
   - `D14` (root `README.md` rewritten from stale Phase 0 / Streamlit to actual Spark `local[*]` + FastAPI + Next.js App Router architecture)

## 2. Unresolved Items Retained Explicitly
1. **`E7_Subgroup_Audit_Validation` (`0.7915 / 0.2831 / 0.0658`)** in `reports/experiment_registry.csv` — origin unverifiable from repo code/artifacts.
2. **Inferred split labels in `experiment_registry.csv`** — no dedicated split column exists (kept marked with `*` on `/experiments`).
3. **Phase 8 Val-Fit tie-handling numerical difference (`D12`)** — CSV `0.788284 / 0.269181 / 0.004524` vs re-scored `0.788386 / 0.271461 / 0.004398` (Brier, Log Loss, and confusion counts match identically).
4. **Silver duplicate-grain wording (`D10`)** — conflicting grain definitions between profiling and Silver summary; not cited as definitive.
5. **E5 off-diagonal transition matrix figure vs table (`D9`)** — only retention diagonals cited.
6. **Human / submission metadata (`D17`)** — registration numbers, faculty guide, ORCIDs, Colab URL, geotagged photo queued for **M9**.
7. **M1 cross-page metric-consistency verification** — scheduled for **M10** final QA.
8. **Next.js `16.4.4` security upgrade** — deferred until separate Git worktree inspection.

## 3. Mirror Synchronization Note
Both `artifacts/models/model_card.json` (served by `GET /api/model/card`) and `models/model_card.json` (legacy mirror, previously identical SHA-256 `623194e7d412b734`) were updated identically in M8 so no stale conflicting copy remains.
