# CreditLens — Milestone 9 Numerical Evidence Audit

**Date:** 2026-12-20  
**Script Executed (Read-Only):** `venv\Scripts\python paper/final/repro/check_numbers.py . paper/final/repro paper/final/latex`  
**Result:** **`checks passed: 251 failed: 0`**

---

## 1. Automated Cross-Check Coverage (`check_numbers.py`)
The read-only audit script verified **251 table-cell values** inside `paper/final/latex/*.tex` directly against:
- `reports/baseline_model_comparison.csv` (Phase 7 val/test ROC-AUC, PR-AUC, log loss, precision/recall, training time)
- `reports/model_comparison.csv` (12 locked test rows)
- `paper/final/repro/frozen_model_rescoring.json` (bootstrap CIs, paired differences, held-out operating points, OOF test/val metrics, risk bands)
- `reports/ablation_results.csv` (all 13 E1 configurations and deltas)
- `reports/calibration_results.csv` (13 E3 imbalance × calibration rows)
- `reports/threshold_analysis.csv` (Phase 8 validation operating points)
- `reports/cost_analysis.csv` & `reports/decision_threshold_analysis.csv` (`1:1`, `2:1`, `5:1`, `10:1`, `20:1`)
- `reports/subgroup_analysis.csv` & `paper/final/repro/subgroup_flag_rates_validation.json` (all 7 defined subgroups + CIs + flag/FPR)
- `reports/e5_shap_stability.csv` (Kendall's τ, Top-10 overlap, Jaccard@3/4/5, band retention diagonals, churn %)

---

## 2. Explicit Separation of Key Metric Configurations (M8 Alignment)

| Metric Family / Variant | Evaluation Split | Sample ($N$) | Source | ROC-AUC | PR-AUC | Brier | ECE | Present & Distinct in Paper? |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Served)* | **Validation** | `46,127` | `subgroup_analysis.csv` / `frozen_model_rescoring.json` | `0.7909` (`0.790945`) | `0.2853` (`0.285314`) | `0.065424` | `0.004168` | **YES** (`4` refs to `0.7909`) |
| Tuned XGBoost *(Uncalibrated)* | **Test (Historical)** | `46,127` | `model_comparison.csv` | `0.789754` | `0.279038` | `0.065953` | `0.003879` | **YES** (`0.7898` / `0.2790`) |
| Tuned XGBoost + Phase 8 Val-Fit Isotonic *(Legacy)* | **Test (Historical)** | `46,127` | `model_comparison.csv` | `0.788284`* | `0.269181`* | `0.066068` | `0.004524`* | **YES** (`D12` tie note included in §XI) |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Re-scored)* | **Test (Historical)** | `46,127` | `frozen_model_rescoring.json` | `0.789643` | `0.273424` | `0.065942` | `0.002410` | **YES** (marked `§` / re-scored) |
| `E7_Subgroup_Audit_Validation` *(UNRESOLVED)* | Validation (claimed) | — | `experiment_registry.csv` row 32 | `0.7915` | `0.2831` | `0.0658` | — | **NOT in `.tex`** — recommend disclosing in `sec_discussion.tex:4` (patch in `M9_PEER_REVIEW.md`) |

*\*Step-function tie handling on re-scoring yields `0.788386 / 0.271461 / 0.004398` (Brier, log loss, and confusion counts identical — `D12`).*

---

## 3. Stale-Value & Forbidden-Claim Keyword Scan (`paper/final/latex/*.tex`)
- `3.4 GB`: **0 hits** (uses verified `2.68 GB`).
- `58,488,893`: **0 hits** (uses verified `58,489,893`).
- `165` (old pytest count): **0 hits** (uses verified `169`).
- `33,830` / `3,518` (bad D3 §13 risk-band counts): **0 hits**.
- `0.0084` (bad D2 ECE): **0 hits**.
- `0.0022`: **2 hits** — both legitimate (ablation `logo_pos_cash` ΔPR `-0.0022` and LR class-weight calibrated ECE `0.0022`); **0** stale D4 hits!
- `0.7915`: **0 hits**.
- `fairness certif`: **0 hits**.
- `blind test`, `causal`, `out-of-time`, `distributed`, `cluster`, `protected.*exclud`: all hits inspected verbatim — **100% are explicit disclaimers or statements of limitations/future work** (e.g., *"not a blind test"*, *"non-causal"*, *"no cluster behaviour measured"*, *"protected characteristics are excluded... is incorrect"*).

---

## 4. Known Numerical Caveats Remaining Explicit
1. **Unresolved E7 registry row (`0.7915`):** Not yet mentioned in `.tex`; add proposed sentence in `M9_PEER_REVIEW.md` before final compile.
2. **Random Forest (`618 MB`):** No bootstrap CIs on Table VII (not re-scored due to file size; disclosed in `repro/README.md`).
3. **E1 ablation CIs:** Only `30` bootstrap resamples (explicitly marked indicative in §XI).
4. **E4 cost sweep (`D13`):** Executed on **uncalibrated** tuned XGBoost validation scores (`1,743` vs `1,720` flagged val defaulters at `τ=0.16`; explicitly disclosed in §XI).
5. **Under-25 ECE CI:** Point estimate `0.006265` sits below percentile lower bound `0.00753` due to finite-sample half-normal bias of binned ECE.
