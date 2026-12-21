# CreditLens — Milestone 9 Submission & Review 3 Readiness Report

**Date:** 2026-12-20  
**Final Recommendation:** **Submission-ready after minor corrections** *(do NOT submit until Critical blockers #1–#4 below are closed by the authors).*

---

## 1. Why This Verdict (Not "Submission-Ready", Not "Major Revision")
- **Why NOT "Submission-Ready" today:** Uncommitted `paper/final/repro/` scripts contradict the paper's public GitHub availability statement; `sec_discussion.tex` needs two small post-M8 patches (updating `28` → `47` API tests, updating the now-fixed model-card exclusion sentence, and naming unresolved `E7 0.7915`); target journal/template, ORCIDs, corresponding-author footnote, faculty-guide decision, 4 manual bib checks, and Turnitin/iThenticate check are still open.
- **Why NOT "Major Revision Required":** All 8 research questions are answered with verified data; **`251 / 251`** numerical table-cell checks pass with **`0` failures**; **`68 / 68`** citations resolve cleanly; the manuscript already discloses every major limitation (single split, single seed, undated corpus, historically accessed test set, `local[*]` Spark, non-causal SHAP, uncalibrated E4 sweeps, active `CODE_GENDER`/`DAYS_BIRTH`, tie-handling `D12`, 30-resample ablation CIs).

---

## 2. Prioritized Pre-Submission Checklist

### Critical (Must Complete Before Submitting Paper)
1. **Commit & publish repository (or revise availability statement):** Currently `paper/final/latex/sec_discussion.tex:62` cites `https://github.com/TSR0705/BIG_DATA_PROJECT` (`v0.9-research`), but M1–M9 fixes and `paper/final/repro/` are uncommitted locally. Commit/push cleanly (or change availability to *"on reasonable request"*). Do **not** commit raw 2.68 GB CSVs or secrets.
2. **Apply the two surgical patches in `M9_PEER_REVIEW.md` and recompile PDF in Overleaf / TeX Live** (`sec_discussion.tex:2` & `sec_discussion.tex:4`), keeping `CreditLens_Final_Paper.pdf` and `CreditLens_Final_Paper_LaTeX.zip` in sync.
3. **Complete author & venue metadata (`D17` / `PAPER_SUBMISSION_NOTES.md` §4):**
   - Select target journal/conference & transfer from generic `IEEEtran [journal]` template if required.
   - Add ORCIDs, corresponding-author / equal-contribution footnote, faculty-guide authorship decision, and confirm consent for the 3 SRM emails in `main.tex:41`.
   - Confirm institutional AI-assistance disclosure wording matches venue policy.
4. **Run institutional similarity check (iThenticate / Turnitin):** Exclude bibliography; note internal `3.5%` 8-gram overlap with the team's own unpublished V2 draft.

### Major (Strongly Recommended Before Submission)
5. **Verify the 4 flagged reference entries manually** (`krishna2024`, `hardt2016`, `naeini2015`, `euaiact` — exact items in `M9_REPRODUCIBILITY_AUDIT.md`).
6. **Document XGBoost/LightGBM version difference** (`3.1.1 / 4.6.0` during Phase 11 evaluation vs `3.2.0 / 4.7.0` pinned in `requirements.lock.txt`).
7. **For Review 3 presentation (`presentation/review3/`):** Fill amber placeholders — faculty guide name/designation, 3 SRM registration numbers, individual role splits, verified Google Colab URL (do **not** link an unverified notebook), and post-review geotagged photograph.

### Minor / Optional
8. Add Random Forest (`618 MB`) bootstrap CIs if compute permits (currently omitted and disclosed).
9. Add one clause to the abstract noting the held-out test partition was historically accessed in Phases 7–8.
10. Optionally track `E7 0.7915` note in `presentation/review3/REVIEW3_MISSING_INFORMATION.md` so slide Q&A matches M8/M9.

---

## 3. Open Project-Wide Items Carried Forward to Milestone 10
- **M1 full cross-page metric-consistency audit** (exact model, calibrator, and split behind every displayed KPI/chart across all 13 dashboard routes).
- **Next.js `16.4.4` security upgrade** (separate Git worktree check, keeping current checkout untouched until verified).
- **Preserved unresolved items:** `E7` `0.7915` registry row, inferred experiment split labels (`*`), `D12` tie-handling delta, `D9` E5 off-diagonals, `D10` Silver duplicate-grain wording, `D13` E4 uncalibrated narrative.
