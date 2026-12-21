# CreditLens — Milestone 9 Reproducibility Package Audit

**Date:** 2026-12-20  
**Scope:** Independent researcher audit — can an external reviewer understand and reproduce CreditLens from this repository?

---

## 1. Reproducibility Checklist

| Component | Status | Verified Source / Value | Notes / Gaps |
| :--- | :---: | :--- | :--- |
| **Python & Core Dependency Lock** | **PARTIAL** | `requirements.lock.txt`: `pyspark==3.5.9`, `scikit-learn==1.6.1`, `xgboost==3.2.0`, `lightgbm==4.7.0`, `shap==0.51.0`, `pandas==2.3.3`, `numpy==2.4.6`, `pyarrow==25.0.1`, `joblib==1.6.0`, `uvicorn==0.54.0`, `pytest==9.1.1` | **Version drift:** `reports/frozen_test_evaluation.md` & `REVIEW3_CONTENT_AUDIT.md` ran with `XGBoost 3.1.1` and `LightGBM 4.6.0`, whereas `requirements.lock.txt` pins `3.2.0` and `4.7.0`. Document exact environment used for final run. |
| **Random Seeds** | **PASS** | `seed = 42` across splits, hyperparameter search, model training, bootstrap CIs (`B=1,000`), SHAP sampling (`n=5,000`), E5 retrains (15×2). | Single seed only — no multi-seed variance study. |
| **Raw Data Source & Schema** | **PASS** (external) | Kaggle Home Credit Default Risk (8 CSV tables, `58,489,893` rows, `2.68 GB`). Explicit `StructType` schemas in `src/ingestion/bronze.py`. | Raw data is local-only (not redistributed in Git per competition terms). Users must download from Kaggle. |
| **Split Construction** | **PASS** | `data/splits/{train,val,test}_indices.parquet` (`215,257 / 46,127 / 46,127`, disjoint, `reports/split_report.json`). | Stratified random single split; no calendar dates for out-of-time split. |
| **Feature Generation (256)** | **PASS** | `src/preprocessing/silver.py`, `src/features/gold.py`, `src/features/feature_engineering.py`, `reports/feature_family_reconciliation.csv` (`240` numeric + `16` categorical). | `configs/spark.yaml`: `local[*]`, `8g` driver memory, `32` shuffle partitions, AQE on. |
| **Model & Calibrator Artifacts** | **LOCAL ONLY** | `phase8_best_xgboost.joblib`, `phase8_calibrated_model.joblib`, `phase11_independent_calibrator.joblib`, `tree_preprocessor.joblib`, `phase11_calibration_metadata.json`, `test_split_shap_values.parquet`. | Large binaries (incl. 618 MB RF) are untracked/not all in remote Git — release/archive plan needed if reviewers require exact re-scoring. |
| **Paper Re-scoring Scripts** | **PASS (local)** / **BLOCKER (remote)** | `paper/final/repro/`: `rescore_frozen_models.py`, `shap_from_artifacts.py`, `subgroup_rates.py`, `make_figures.py`, `check_numbers.py`, `README.md`, + 3 output JSONs. | **Currently uncommitted locally!** Must be committed & pushed (matching `v0.9-research` or new tag) before citing the GitHub URL in the paper. |
| **Experiment Registry** | **PARTIAL** | `reports/experiment_registry.csv` (`32` rows, seeds, commit hashes, UTC timestamps, runtimes). | **Missing:** dedicated `evaluation_split` column (family-inferred `*` only). **Unresolved:** row 32 (`E7_Subgroup_Audit_Validation`, `0.7915`). |
| **Model Card** | **PASS** (post-M8) | `artifacts/models/model_card.json` & identical mirror `models/model_card.json` (SHA-256 `1edefe7396717041`). | Reconciled in M8 (`D5`, `D6`, `E7`, `D6-SF`); local path redacted dynamically by API. |
| **LaTeX Build Toolchain** | **UNAVAILABLE locally** | `paper/final/latex/` (`main.tex`, 9 `sec_*.tex`, `refs.bib`, `main.bbl`, 10 PDF figures), `CreditLens_Final_Paper_LaTeX.zip`, `CreditLens_Final_Paper.pdf`. | `pdflatex` and `bibtex` are **not installed** locally; authors must recompile in Overleaf or TeX Live after applying the two M9 patches. |
| **Google Colab Link (Review 3)** | **MISSING** | Only local `notebooks/BDE_Assignment_Loan_Default_Classification_Clustering.ipynb` exists (not verified against final metrics). | Do **not** submit unverified Colab link. |

---

## 2. Bibliography & Citation Check
- **`paper/final/latex/refs.bib`:** **`68` entries, `68` unique cited keys, `0` uncited, `0` missing keys.**
- **4 entries requiring one manual publisher-record spot check before submission** (flagged in `PAPER_SUBMISSION_NOTES.md` §6):
  1. `krishna2024` — TMLR venue/year (OpenReview blocks automated fetch; title & author order verified from arXiv `2202.01602`).
  2. `hardt2016` — NIPS 2016 pages `3315--3323`.
  3. `naeini2015` — AAAI 2015 pages `2901--2907` (DOI `10.1609/aaai.v29i1.9602` verified).
  4. `euaiact` — exact wording of Annex III, point 5(b) (Recital 58 verified).

---

## 3. Non-Reproducible / Missing Historical Metadata
- Origin of `reports/experiment_registry.csv` row 32 (`E7_Subgroup_Audit_Validation`, `0.7915 / 0.2831 / 0.0658`) — unverifiable from repository code.
- Individual single-fit wall-clock training time of tuned XGBoost.
- Exact Git commit-level authorship split (all commits from one Git account).
- Institutional Turnitin / iThenticate similarity score (only internal 8-gram overlap vs unpublished V2 draft: `3.5%` noted in `PAPER_SUBMISSION_NOTES.md`).
