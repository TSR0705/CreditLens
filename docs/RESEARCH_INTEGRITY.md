# CreditLens — Research Integrity & Data Provenance Notes

This document summarizes key methodological facts, reconciliations, and explicit limitations behind the numbers displayed in CreditLens.

## 1. Strict Split & Calibrator Separation

Three historical test metrics exist in project artifacts because they evaluate **different model/calibrator configurations** — they are kept strictly separate across the UI and docs:

| Configuration | Split (`N=46,127`) | Source | ROC-AUC | PR-AUC | Brier | Log Loss | ECE |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Served)* | **Validation** | `reports/subgroup_analysis.csv` | `0.790945` | `0.285314` | `0.065424` | `0.235339` | `0.004168` |
| Tuned XGBoost *(Uncalibrated)* | **Test (Historical)** | `reports/model_comparison.csv` | `0.789754` | `0.279038` | `0.065953` | `0.236690` | `0.003879` |
| Tuned XGBoost + Phase 8 Val-Fit Isotonic *(Legacy)* | **Test (Historical)** | `reports/model_comparison.csv` | `0.788284`* | `0.269181`* | `0.066068` | `0.238657` | `0.004524`* |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Re-scored)* | **Test (Historical)** | `paper/final/repro/frozen_model_rescoring.json` | `0.789643` | `0.273424` | `0.065942` | `0.236661` | `0.002410` |

*\*Step-function tie handling on re-scoring produces `0.788386 / 0.271461 / 0.004398` (identical Brier, log loss, and confusion counts).*

- **Calibration fitting populations (`D5`):**
  - Legacy Phase 8 calibrator: fitted on validation holdout (in-sample warning applies on validation).
  - Served Phase 11 calibrator: 5-fold stratified out-of-fold (OOF) isotonic regression fitted **exclusively** on the `215,257` training rows (`0` validation and `0` test rows accessed).
- **Test partition label:** Always labelled **Test (Historical Access)** because the test split was evaluated during Phases 7–8.

## 2. Known Discrepancies & Honest Disclosures

- **Unresolved `E7` registry row:** `reports/experiment_registry.csv` (`E7_Subgroup_Audit_Validation`) records `ROC-AUC 0.7915 / PR-AUC 0.2831 / Brier 0.0658`, whereas `reports/subgroup_analysis.csv` reports `0.790945 / 0.285314 / 0.065424`. Both values remain visible on `/fairness-audit` and `/experiments` without silent replacement.
- **Inferred experiment split labels (`*`):** `experiment_registry.csv` lacks a dedicated `split` column; `/experiments` marks inferred split tags explicitly with `*`.
- **Decision cost ratios (`E4`):** `5:1` (`τ*=0.16`), `10:1` (`τ*=0.09`), and `20:1` (`τ*=0.06`) are **assumed analytical FN:FP ratios**, not real-world lender monetary losses. Threshold curves in `decision_threshold_analysis.csv` use uncalibrated tuned XGBoost validation probabilities (`D13`).
- **Sensitive features & fairness:** `CODE_GENDER` (#2 global SHAP) and `DAYS_BIRTH` are active model inputs. `/fairness-audit` is an **exploratory subgroup audit** with 1,000 paired bootstrap CIs (`seed=42`, retaining `Unknown / Missing`, `N=1`) — **not** a fairness certification or legal compliance statement.
- **Genuine vs. Illustrative scoring:**
  - `GET /api/applicants/{id}/score` → **`GENUINE_MODEL`** (frozen 256-feature XGBoost + OOF Isotonic + TreeSHAP).
  - `POST /api/applicants/predict-risk` → **`ILLUSTRATIVE_HEURISTIC`** (6-input ratio demo formula, never represented as XGBoost or SHAP).
- **Spark execution mode:** Offline ETL ran on a single machine using PySpark 3.5 `local[*]` — not a multi-node distributed cluster.
- **Historical dataset:** 2018 Kaggle Home Credit Default Risk benchmark; no application dates exist, so no temporal drift claim is made.
