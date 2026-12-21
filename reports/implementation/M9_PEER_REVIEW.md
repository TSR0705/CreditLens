# CreditLens — Milestone 9 Peer Review Report

**Manuscript Reviewed:** *Beyond AUC: A Decision-Centric and Reliability-Audited Evaluation of Multi-Table Consumer Credit Default Prediction* (`paper/final/CreditLens_Final_Paper.pdf`, 22 pages, generic `IEEEtran [journal]`, 68 references, LaTeX source in `paper/final/latex/`)  
**Target Venue:** Generic `IEEEtran [journal]` class — **no specific target journal or conference is documented in the repository** (must be selected by authors; do not invent one).  
**Review Date:** 2026-12-20  
**Reviewer Posture:** Critical external peer reviewer assessing scientific validity, honesty, novelty framing, bibliography integrity, and submission readiness.

---

## Overall Verdict: **Submission-ready after minor corrections** *(contingent on external/author blockers)*

The scientific writing is unusually disciplined and transparent: it makes **zero** inflated claims of algorithmic novelty, distributed Spark clusters, causal SHAP, fairness certification, blind holdouts, or production deployment. Its core automated numerical audit (`paper/final/repro/check_numbers.py`) passes **`251 / 251` table-cell checks** with **`0` failures**, and all **`68` bibliography keys** are cited with **`0` missing / `0` uncited**. However, **it cannot be submitted as-is** until the Critical/Major author, repository-availability, and post-M8 consistency items below are resolved.

---

## 16-Area Peer Review Assessment

| # | Area | Severity | Assessment | Evidence / Action |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Title & Abstract Accuracy** | **Minor** | Accurate and well-scoped. States single dataset, single random split, `local[*]`, no algorithmic novelty, and reports `0.790` ROC-AUC / `0.279` PR-AUC (uncalibrated XGBoost test), `τ=0.16` (43% recall vs <5%), `Kendall τ=0.72`, `CODE_GENDER` #2 attribution. | Consider specifying in the abstract that the held-out test split was historically accessed during Phases 7–8 (currently disclosed in §VII/§XI rather than abstract). |
| 2 | **Research Problem & Motivation** | **OK** | Clear framing around imbalance (`8.07%` default rate → `91.93%` trivial accuracy), probability trust, unequal error costs, and explanation stability. | No change needed. |
| 3 | **Related Work & Citation Quality** | **Major** *(pre-sub check)* | Strong coverage (68 references, recent 2022–2026 credit-scoring/XAI/calibration studies including `ayari2026`, `ballegeer2025`, `lin2025`, `carriero2025`, `krishna2024`). Zero uncited or broken keys. | **Manually verify 4 un-fetched reference fields** before submission (`krishna2024` TMLR venue/year, `hardt2016` pages `3315--3323`, `naeini2015` pages `2901--2907`, `euaiact` Annex III point 5(b) wording). |
| 4 | **Research Questions & Contributions** | **OK** | Explicitly states *"None of these is a new algorithm."* Contributions rest on auditable multi-table pipeline + integrated reliability/stability/decision evaluation. | No change needed. |
| 5 | **Dataset Description & Limitations** | **OK** | Correctly states `58,489,893` rows, 8 CSV tables, `2.68 GB` (not stale `3.4 GB`), `307,511` labelled applicants, undated single lender, anonymised columns, opaque external scores. | No change needed. |
| 6 | **Big Data Pipeline Methodology** | **OK** | Explicitly documents `local[*]` on a single 16 GB laptop, Bronze/Silver/Gold schema enforcement, 22 anomaly flags, aggregate-first/join-second, zero row inflation across 10 joins. | Clarify `D10` duplicate-grain wording if Silver summary is linked in repo. |
| 7 | **Multi-Table Feature Engineering** | **OK** | Accurate **256** features (`240` numeric + `16` categorical); clear explanation of ratios and relational aggregations. | No change needed. |
| 8 | **Experimental Design & Leakage Prevention** | **Major** *(inherent)* | Transparently discloses **stratified random single split, single seed (`42`), no out-of-time test, and historically accessed test split** (Phases 7–8). Structural name-based leakage audit cannot prove temporal safety. | Cannot be fixed without new data/splits; keep prominent in Limitations. |
| 9 | **Model Comparison & Class Imbalance** | **Minor** | Honest paired bootstrap showing XGBoost vs LightGBM and tuned vs untuned differences lie inside 95% CIs. Random Forest (`618 MB`) lacks bootstrap CIs. | Optionally compute RF bootstrap CIs or retain explicit note (`repro/README.md`). Note E3 grid uses 80% of train with smaller RF (disclosed in §XI). |
| 10 | **Probability Calibration** | **OK** | Excellent catch and remediation of Phase 8 in-sample val-fit isotonic leakage vs Phase 11 5-fold Stratified OOF (`215,257` train rows, `0` val/test rows). Properly separates uncalibrated, val-fit, and OOF metrics. | Keep `D12` tie-handling note intact. |
| 11 | **Threshold & Cost-Sensitive Analysis** | **Minor** | Correctly frames `5:1`, `10:1`, `20:1` as assumed scenarios, checks Bayes rule, and discloses that `E4` sweeps ran on **uncalibrated** scores (`D13`; `1,743` vs `1,720` flagged val defaulters at `τ=0.16`). | Clearly reiterate no monetary savings claimed (already done). |
| 12 | **SHAP Explainability & Stability** | **OK** | Correctly separates global ranking stability (`τ=0.7182`, Top-10 `86.29%`) from per-applicant stability (`Jaccard@3 0.4993`) and SMOTE degradation (`τ=0.4845`). Non-causal disclaimer present. | Keep `D9` off-diagonal transition matrix disclaimer (only retention diagonals cited). |
| 13 | **Subgroup Analysis & Fairness Limitations** | **Major** *(disclosure sync)* | Paper honestly reports `CODE_GENDER` (#2 SHAP), `Unknown / Missing (N=1)` undefined, and base-rate impossibility trade-offs. | **Update `sec_discussion.tex:4`** (see patch below) — it still says `model_card.json` falsely claims protected features are excluded, which **M8 already fixed**, and it does **not** explicitly name the unresolved `E7` registry row (`0.7915`). Also no ablation without `CODE_GENDER`/`DAYS_BIRTH` exists (properly listed as future work). |
| 14 | **Results Interpretation** | **OK** | Nuanced synthesis (*decision rule > swapping good boosted trees*; *weighting vs thresholding*; *in-sample calibration trap*). | No change needed. |
| 15 | **Reproducibility** | **Critical** *(repo sync)* | `sec_discussion.tex:62` cites `https://github.com/TSR0705/BIG_DATA_PROJECT` (`v0.9-research`) containing `repro/` scripts — **currently uncommitted locally!** Also `sec_discussion.tex:2` says `"28 endpoint tests"` (now `47` API tests after M2). | Commit/push `repro/` scripts & M1–M9 changes (or change availability sentence) **before** submission. Note `requirements.lock.txt` (`xgboost==3.2.0`, `lightgbm==4.7.0`) vs Phase 11 runtime (`3.1.1`, `4.6.0`). |
| 16 | **Limitations, Author Info & Formatting** | **Critical** *(human items)* | Target journal/template undecided; missing ORCIDs, corresponding author / equal-contribution footnote, faculty-guide authorship decision, institutional similarity check (iThenticate/Turnitin). | Resolve all author/venue items in `M9_SUBMISSION_READINESS.md` before submission. Verify consent for the 3 SRM emails in `main.tex:41`. |

---

## Proposed Exact Text Patches (Do NOT Apply Without Local LaTeX Toolchain)
> **Note:** `pdflatex` and `bibtex` are **not installed** in this environment. To prevent silent divergence between `paper/final/latex/*.tex` and the compiled `CreditLens_Final_Paper.pdf` / `CreditLens_Final_Paper_LaTeX.zip`, no `.tex` or `.pdf` files were modified directly in M9. Apply these two surgical patches in Overleaf (or locally with TeX Live) before compiling the camera-ready PDF:

1. **`sec_discussion.tex:2` (Serving-layer test count & routes):**
   - Replace `"28 endpoint tests passed in the recorded run."` with `"47 API and artifact-endpoint tests passed in the post-remediation suite (with 13 dashboard routes serving live backend responses; the 6-input calculator remains an explicitly labelled illustrative heuristic)."`
2. **`sec_discussion.tex:4` (M8 Model Card reconciliation + unresolved E7 `0.7915` disclosure):**
   - Replace `"One statement in the model card, that protected characteristics are excluded from the features, is incorrect for the frozen model and is superseded by Section~\ref{sec:xai}."` with `"An earlier draft of the model card incorrectly stated that protected characteristics were excluded and spliced metrics across test configurations; both were reconciled in Milestone~8 (while retaining legacy entries for provenance). One historical row in \texttt{experiment\_registry.csv} (\texttt{E7\_Subgroup\_Audit\_Validation}, ROC-AUC 0.7915) cannot be reproduced from the three saved tuned validation vectors (0.7911, 0.7927, 0.7909) and remains flagged as unresolved rather than silently replaced."`

## Novelty Assessment
The manuscript does **not** overclaim novelty — it explicitly frames itself as an **empirical, engineering-audited evaluation** combining existing methods (`XGBoost`, `isotonic regression`, `SMOTE`, `TreeExplainer`). That positioning is honest and appropriate for an empirical software/ML evaluation venue (e.g., *IEEE Access* or applied-ML engineering journals — final venue choice belongs to the authors). It would **not** satisfy a methods-novelty venue requiring a new algorithm.
