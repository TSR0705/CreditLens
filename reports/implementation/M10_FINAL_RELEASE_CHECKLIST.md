# CreditLens — Milestone 10 Final Release Checklist

**Date:** 2026-12-20  
**Overall Verdict:** **Controlled Local Academic Demo Ready — NOT Public Production Ready / NOT Camera-Ready Paper Yet**

---

## Release Status Summary

| Domain | Verdict | Key Evidence / Gate |
| :--- | :---: | :--- |
| **Local Dashboard & API Prototype** | **PASS (Ready)** | `14/14` routes PASS, `0` console errors, `0` unexpected HTTP ≥ 400, `92` backend tests PASS, `tsc` `0`, `eslint` `0`, `next build` `17/17`, `0` secret leaks. |
| **Scientific & Evidence Integrity** | **PASS (With Explicit Disclaimers)** | `M8` reconciled `D5`/`D6`/`E7-legacy`/`D6-SF`; `M9` verified `251/251` paper cells & `68/68` citations; unresolved `E7 0.7915` & inferred split labels kept openly visible. |
| **Frontend Security Upgrade** | **PENDING APPROVAL** | `next@16.5.3` verified green in isolated worktree (`TSC=0`, `LINT=0`, `BUILD=0`); primary checkout intentionally untouched at `16.4.4`. |
| **Container / Public Deployment** | **BLOCKED (Pre-hosting)** | `Dockerfile` missing `COPY configs` and `COPY paper/final/repro`; ephemeral JSONL log; no auth/rate limiting; no live cloud deployment performed. |
| **Research Paper Submission** | **MINOR CORRECTIONS + AUTHOR BLOCKERS** | Commit/push `repro/` scripts, apply 2 `sec_discussion.tex` patches in Overleaf, select venue, add ORCIDs/faculty decision/SRM email consent, verify 4 bib fields, run iThenticate/Turnitin. |
| **Review 3 Presentation** | **PENDING HUMAN INPUT** | Fill amber placeholders: faculty guide name/designation, 3 SRM registration numbers, role splits, verified Colab URL, post-review geotagged photo. |

---

## Checklist Before Any Controlled Public Release
- [ ] Approve & apply `next@16.5.3` + `eslint-config-next@16.5.3` upgrade in primary checkout (and resolve dev-only `cross-spawn` CRITICAL advisory).
- [ ] Add `COPY --chown=user:user configs /app/configs` and `COPY --chown=user:user paper/final/repro /app/paper/final/repro` to `Dockerfile`, rebuild Linux container, and re-test all Milestone 2 endpoints inside Docker.
- [ ] Decide handling of `artifacts/predictions/prediction_log.jsonl` (exclude dev/test rows or replace with durable DB if persistence is needed).
- [ ] Commit & tag the M0–M10 repository state cleanly (never commit raw 2.68 GB CSVs or secrets).
- [ ] Apply the two `sec_discussion.tex` patches (`M9_PEER_REVIEW.md`) in Overleaf/TeX Live and recompile PDF + ZIP.
- [ ] Complete all M9 author/venue/citation/similarity checks.

## Preserved Unresolved Research Issues (Do Not Silently Erase)
1. `E7_Subgroup_Audit_Validation` (`0.7915 / 0.2831 / 0.0658`) in `reports/experiment_registry.csv` — provenance unverifiable.
2. Inferred split labels (`*`) in `reports/experiment_registry.csv` (no dedicated split column).
3. `D12` tie-handling delta on Phase 8 val-fit test re-score (`0.788284/0.269181` CSV vs `0.788386/0.271461` re-scored).
4. `D13` E4 narrative label (`decision_threshold_analysis.csv` uses **uncalibrated** tuned XGBoost validation scores).
5. `D9` E5 off-diagonal transition matrix mismatch & `D10` Silver duplicate-grain wording.
6. Minor cosmetic note: `/calibration` Reliability Diagram legend slightly close to x-axis title.
