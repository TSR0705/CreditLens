# CreditLens — Implementation Progress Log

## Milestone 0 — Baseline Audit (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — Read-only audit finished; awaiting progression to Milestone 1.

1. **What was implemented:** Full repository, route, component, artifact, test, and discrepancy audit across Phases 0–12.
2. **Files created:**
   - `reports/implementation/IMPLEMENTATION_BASELINE.md`
   - `reports/implementation/FEATURE_PRESERVATION_MATRIX.md`
   - `reports/implementation/IMPLEMENTATION_PROGRESS.md`
3. **Files modified:** None (strict read-only audit).
4. **Existing features preserved:** 100% — all uncommitted deployment-prep files and frozen Phase 0–11 artifacts untouched.
5. **Bugs/Discrepancies identified (to fix in subsequent milestones):**
   - P0 fabricated 2020–2024 `TIME_TREND` in `DefaultRateProfile.tsx`
   - P0 hardcoded mock Data Pipeline cards (`240` features vs `256`, `~1.8 GB` vs `2.68 GB`, `99.2%` valid, `"Distributed"`)
   - P0 hardcoded/synthetic Model Performance & Research Insights comparison tables and SVG curves
   - P0 unconditional calibration reliability claim in `understand-results/page.tsx` and ignored `?id=` on `/check-risk`
   - P0 `prediction_log.jsonl` mislabelling (81 heuristic + 10 sample entries tagged with XGBoost model version) and `_recent_view()` classification rule
   - P0 relative path `pathlib.Path("artifacts/...")` in `prediction_service.py` line 39
   - P0 outdated `TechStackCard.tsx`, placeholder `TeamCard.tsx`, `"Rahul Sharma"` fallback in `Header.tsx`
   - Off-by-one in prior audit: `experiment_registry.csv` contains **32** completed runs (not 33)
   - Prior audit prose discrepancies vs actual CSVs (`subgroup_analysis.csv` Female N=30,268/0.7965, Male N=15,858/0.7763; `e5_shap_stability.csv` Kendall's tau 0.7182 not >0.88)
   - `model_card.json` mixed test metrics & in-sample E7 findings
6. **New endpoints:** None yet (planned for Milestone 2).
7. **Baseline test results:**
   - `pytest tests/test_api_endpoints.py -q`: **28 passed, 1 warning in 28.34s**
   - `tsc -p frontend/tsconfig.json --noEmit`: **PASS (0 errors)**
   - `npm --prefix frontend run lint`: **PASS (0 errors)**
8. **Build results:** Not re-run in Milestone 0 (read-only audit).
9. **Remaining issues:** Milestones 1–10 pending.
10. **Known risks:** Uncommitted deployment-prep changes exist in working tree; preserve them carefully in every subsequent milestone.
11. **Metric/artifact discrepancies:** Cataloged in `IMPLEMENTATION_BASELINE.md` §6.
12. **Screenshots:** None (no UI edits in Milestone 0).

---

## Milestone 1 — P0 Scientific Integrity & Bug Repairs (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — All requested P0 repairs implemented, verified, built, linted, and visually inspected. Stopped before Milestone 2.

1. **What was implemented:**
   - **Backend provenance, SHAP path & curves:**
     - Fixed `_get_genuine_shap_factors()` in `api/app/services/prediction_service.py` to use `SHAP_TEST_VALUES_PATH` from `api/app/core/config.py`.
     - Audited `score_sample()` (0 callers across `api/`, `src/`, `tests/`, `scripts/`) and disabled it safely with a deprecation `RuntimeError` so it can never inject fake seeded records; corrected the misleading `predict_applicant_risk()` docstring.
     - Renamed KPI `"Model Accuracy"` → `"ROC-AUC"` (`Validation split (Validation)`) and updated `key_takeaways` in `api/app/services/data_service.py` to reference actual top SHAP drivers and `Spark local[*]`.
     - Fixed `_recent_view()` classification in `api/app/services/data_service.py` so legacy `check_risk` heuristic rows (81 previously mislabelled) classify as `ILLUSTRATIVE_ESTIMATE`, legacy `sample` rows (10 previously mislabelled) classify as `SEEDED_SAMPLE`, and only genuine scored `sk_id_curr` model rows classify as `GENUINE_MODEL` — preserving all historical lines in `prediction_log.jsonl`.
     - Extended `api/app/schemas/research.py` and `get_research_metrics()` with `evaluation_partition` and `log_loss`.
     - Added read-only `GET /api/model/curves` in `api/app/routes/model.py` backed directly by `paper/final/repro/frozen_model_curves.json` (no synthetic fallback).
   - **Dashboard Overview:** Removed fabricated 2020–2024 `TIME_TREND` from `DefaultRateProfile.tsx` (defaults to real `age` bands with `credit`/`income` switching and source footnote); removed hardcoded `BENCHMARK_FACTORS` fallback from `TopRiskFactors.tsx`; updated `RecentPredictions.tsx` to use strict backend `inference_type` with honest `Model`/`Heuristic`/`Sample` badges and `?id=` routing to `/understand-results`.
   - **Model Performance:** Removed synthetic SVG `rocPoints`, `prPoints`, `calibPoints` and hardcoded `BENCHMARKS` / `DEFAULT_METRICS`. Replaced with real Plotly ROC, Precision–Recall, and Reliability curves from `/api/model/curves`, live 12-row table from `reports/model_comparison.csv` via `/api/research/metrics`, and explicit `Validation` vs `Test (Historical)` toggle.
   - **Data Pipeline:** Replaced `240` → `256` features (`240 numeric + 16 categorical`), `~ 1.8 GB` → `2.68 GB` raw CSV (`797.5 MB` Bronze, `804.4 MB` Silver Parquet), removed unsupported `99.2% Valid / 0.8% Missing` donut in favor of verified Silver cleaning / Gold join audits, corrected `"Distributed"` → `Spark local[*]`, and updated `FeatureCategoriesCard.tsx` to exact 8-family counts summing to 256 (`feature_family_reconciliation.csv`).
   - **Applicant ID & SHAP Flow:** Implemented Suspense-wrapped `?id=` handling on `/check-risk` and `/understand-results`; prevented `sessionStorage` cross-applicant bleed; removed hardcoded `APP-105781` fallback on `/understand-results`; guarded calibration reliability text to `GENUINE_MODEL` only; removed `"(SHAP Analysis)"` label from heuristic factors; switched `FeatureImpactChartCard.tsx` to dynamic Plotly diverging bars (fixes clipping of TreeSHAP log-odds values like `-0.8886`).
   - **About & Header:** Replaced `"Rahul Sharma"` fallback and personal avatar in `Header.tsx` with `"Guest User"` / neutral icon and wired search results to navigate to `/understand-results?id=`; corrected `TechStackCard.tsx` (FastAPI, Next.js, Parquet/Joblib, Spark `local[*]`), `TeamCard.tsx` (`Tanmay Singh`), and `DatasetCard.tsx` (`256` features, `58,489,893` rows, `2.68 GB` CSV).

2. **Files created:** None (in-place repairs to existing components, preserving layout and architecture).
3. **Files modified (Milestone 1):**
   - Backend: `api/app/core/config.py`, `api/app/routes/model.py`, `api/app/schemas/research.py`, `api/app/services/data_service.py`, `api/app/services/prediction_service.py`
   - Tests: `tests/test_api_endpoints.py` (+9 regression tests: 28 → 37)
   - Frontend types/API: `frontend/types/index.ts`, `frontend/lib/api.ts`
   - Frontend components/pages: `DefaultRateProfile.tsx`, `TopRiskFactors.tsx`, `RecentPredictions.tsx`, `Header.tsx`, `TechStackCard.tsx`, `TeamCard.tsx`, `DatasetCard.tsx`, `RiskFactorsCard.tsx`, `WhatDoesThisMeanCard.tsx`, `frontend/app/check-risk/page.tsx`, `WhyThisPredictionCard.tsx`, `FeatureImpactChartCard.tsx`, `frontend/app/understand-results/page.tsx`, `RocCurveCard.tsx`, `PrCurveCard.tsx`, `CalibrationCurveCard.tsx`, `MetricCardsRow.tsx`, `ModelComparisonCard.tsx`, `frontend/app/model-performance/page.tsx`, `PipelineKpiRow.tsx`, `DatasetOverviewCard.tsx`, `DataQualityCard.tsx`, `FeatureCategoriesCard.tsx`, `PipelineFlowCard.tsx`
4. **Existing features preserved:** All 7 existing routes, sidebar/mobile navigation, `Cmd/Ctrl+K` search, 6-input heuristic form + strict 422 validation, hero 3D visual, applicant donut, sparklines, frozen model/calibrator/SHAP artifacts, Docker deployment prep, and all 199 historical `prediction_log.jsonl` rows.
5. **Bugs fixed:** Fabricated trend, hardcoded SHAP fallback, synthetic SVG curves, hardcoded model comparison table, val-vs-test mislabeling, `240` vs `256` features, `1.8 GB` / `99.2%` / distributed claims, `model_version` heuristic misclassification, relative SHAP path, disabled unused `score_sample()`, `?id=` routing, cross-applicant `sessionStorage` bleed, unconditional calibration claim, dynamic chart scaling, placeholder team/tech stack/user fallback.
6. **New endpoints:** `GET /api/model/curves?partition=val|test&model_key=...` (read-only over `frozen_model_curves.json`).
7. **Test results (before → after):**
   - `pytest tests/test_api_endpoints.py`: `28 passed` → **`37 passed, 1 warning in 8.12s`**
   - `tsc -p frontend/tsconfig.json --noEmit`: `0 errors` → **`0 errors`**
   - `npm --prefix frontend run lint`: `0 errors` → **`0 errors`** (after fixing 4 `react-hooks/set-state-in-effect` warnings introduced during M1)
   - `npm --prefix frontend run build`: **`exit 0`, 10/10 pages prerendered static** *(Note: Next.js 16.4.4 emitted a known-security-vulnerability upgrade advisory recommending `next upgrade --agent=security`.)*
8. **Browser verification:** Host-observed verification across `http://localhost:3000`: `/`, `/model-performance`, `/data-pipeline`, `/understand-results?id=100339`, `/check-risk?id=100002`, `/about` — all **6/6 PASS**, zero console errors, zero HTTP >= 400 errors. Host-verified screenshot: `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/95d130b6-c6df-4bdc-8ded-c8d6bccc2fd5/final_step_24.png`.
9. **Remaining issues (for Milestones 2–9):**
   - `/research-insights` tabs (`ModelComparisonTestCard.tsx`, `MultiRocCurveCard.tsx`, `DatasetSetupCard.tsx`, etc.) still contain hardcoded prose/tables — scheduled for Milestone 3 API integration.
   - `/data-pipeline` values are verified canonical constants today; dynamic binding to `GET /api/data/pipeline-metrics` is scheduled for Milestones 2–3.
   - Missing new pages: `/decision-analysis` (M4), `/experiments` (M5), `/fairness-audit` (M6), `/prediction-history` + Feature Dictionary + Model Card/Evidence Ledger (M7).
   - Documentation reconciliation (`model_card.json`, `D2`–`D15`, `README.md`) scheduled for Milestone 8.
   - Minor UI polish spotted in browser verification: slight ellipsis truncation on Dashboard `ROC-AUC` card subtitle (`Validation split (Valida...`) and `Default Rate Profile` subtitle, plus native arrow next to custom chevron in `Employment Type` select and green gauge arc on `High Risk` 36% score.
10. **Known risks & Next.js advisory:** Next.js `16.4.4` flagged a security vulnerability advisory during `next build`. No dependency upgrade was run automatically without user consent.
11. **Unresolved data discrepancies:**
    - `model-performance` curve plots use `tuned_xgb_iso_oof` (re-scored in `frozen_model_curves.json`), while the Test CSV KPI cards/table display Phase 8 validation-fitted calibrator rows from `reports/model_comparison.csv` (explicitly labelled in subtitles and insights). Full reconciliation of `model_card.json` and `D2`–`D15` remains for Milestone 8.

---

## Milestone 1.1 — Model Performance Alignment, UI Polish & Next.js Advisory Audit (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — Stopped before Milestone 2. Zero frozen artifacts or dependency lockfiles modified.

### 1. Model Performance Artifact Reconciliation & Fix
- **Root Cause Identified:** On the **Test (Historical)** tab during Milestone 1, the ROC/PR/Reliability curves plotted `tuned_xgb_iso_oof` (Phase 11 OOF calibrator: test ROC-AUC `0.789643`, PR-AUC `0.273424`, Brier `0.065942`, Log Loss `0.236661`, ECE `0.002410`), while the KPI cards and curve badges displayed `reports/model_comparison.csv`'s `Calibrated XGBoost` row (`tuned_xgb_iso_val_fit`, Phase 8 validation-fitted calibrator: test ROC-AUC `0.788284`, PR-AUC `0.269181`, Brier `0.066068`, Log Loss `0.238657`, ECE `0.004524`).
- **Exact Configuration Mapping (`paper/final/repro/rescore_frozen_models.py`):**
  - `tuned_xgb_iso_oof`: `phase8_best_xgboost.joblib` + `phase11_independent_calibrator.joblib` (5-fold Stratified OOF strictly on train; zero val/test leakage; matches `subgroup_analysis.csv` Overall on validation).
  - `tuned_xgb_iso_val_fit`: `phase8_calibrated_model.joblib` (fitted on validation split; in-sample on val `ECE=0.000017`; re-scored test `0.788386 / 0.271461 / 0.004398` vs CSV `0.788284 / 0.269181 / 0.004524` due to step-function tie-handling — Brier `0.066068` and Log Loss `0.238657` identical).
  - `tuned_xgb`, `xgb_baseline`, `lgbm_baseline`, `lr_baseline`: all match `reports/model_comparison.csv` on test to 6 decimals.
- **Fix Applied:**
  - Extended `GET /api/model/curves` (`api/app/routes/model.py`, `api/app/core/config.py`) to return matched `metrics`, `model_label`, `artifact`, `calibration_note`, `sample_size`, and `defaults` from `paper/final/repro/frozen_model_rescoring.json` alongside `frozen_model_curves.json`.
  - Updated `frontend/app/model-performance/page.tsx` with a Model Variant dropdown (all 6 re-scored variants) paired with the Validation / Test (Historical) toggle. **All 5 KPIs + all 3 curve cards now bind strictly to the same prediction vector.**
  - Added an explicit in-sample warning banner when `tuned_xgb_iso_val_fit` + `Validation` is selected.
  - Clearly separated `ModelComparisonCard.tsx` as **"Canonical Recorded Table — Test Split (Historical Access)"** (`reports/model_comparison.csv`) with explicit notes explaining Phase 11 OOF, Random Forest (618 MB, not re-scored), and the Phase 8 tie-handling delta.

### 2. Minor UI Polish Fixes
- `api/app/services/data_service.py`: shortened `ROC-AUC` KPI subtitle to `"Validation (N=46,127)"` to prevent truncation.
- `frontend/components/dashboard/DefaultRateProfile.tsx`: shortened subtitle to `` `Rate by ${profile.label.toLowerCase()} (no calendar dates)` ``.
- `frontend/components/check-risk/GaugeChart.tsx`: risk-band-aware arc gradient (`<9%` green, `9–<25%` amber, `>=25%` red) so `36.0% High Risk` displays a red arc.
- `frontend/components/check-risk/ApplicantDetailsForm.tsx`: added explicit `WebkitAppearance`/`MozAppearance`/`backgroundImage: "none"` and `leading-normal` on the `Employment Type` `<select>`.

### 3. Next.js Security Advisory Investigation (No Upgrade Performed)
- **Vulnerable Direct Dependency:** `next@16.4.4` (7 moderate advisories; all affect `<=16.4.4` and are patched in `16.4.5+`, `npm audit` recommends `16.5.3` non-breaking minor):
  - `GHSA-mfr8-8qww-v76h` (cache disclosure across root params with `use cache` + `unstable_cache`)
  - `GHSA-vc7v-qv4w-wrv8` (cache leak in nested `use cache` streams)
  - `GHSA-7qx7-33qx-rqx2` (SVG rejection bypass in image optimization)
  - `GHSA-f3mh-rxg3-f5g2` (HttpOnly cookie exposure on Edge runtime routes)
  - `GHSA-pc58-hwjq-p385` (cross-client response injection in self-hosted fetched responses)
  - `GHSA-rhh4-g77r-r9qj` (cross-user cache disclosure/poisoning in `use cache` with binary args)
  - `GHSA-vvgp-ww4w-46vf` (cache poisoning of shared fallback shells in Cache Components)
- **Other `npm audit` Findings (Transitive Dev Dependencies):** `cross-spawn@7.0.0–7.1.0` (`GHSA-ghv9-86vm-4v8m` critical, `GHSA-m6qr-m48x-3xhh` high, `GHSA-w3gc-668g-rf8f` high — Windows command/argument injection) and `minimatch` via `@typescript-eslint` / `typescript-eslint` (moderate).
- **Compatibility & Exposure Assessment:** CreditLens currently uses client-side fetches + static prerendered pages (no user auth cookies, no Edge runtime routes, no `use cache` with user data), so live runtime exposure is low; however, `GHSA-vvgp-ww4w-46vf` applies to Cache Components (`next build` reports Cache Components enabled), and upgrading `next` + `eslint-config-next` together to `16.5.3` (or minimal patch `16.4.5+`) on a separate branch/worktree is recommended before public hosting. `package.json` and `package-lock.json` were **NOT** modified.

### 4. Verification Results
- `pytest tests/test_api_endpoints.py -q`: **`37 passed, 1 warning in 10.62s`** (now verifies exact `metrics` + `artifact` provenance and distinct `oof` vs `val_fit` values).
- `tsc -p frontend/tsconfig.json --noEmit`: **`PASS (0 errors)`**
- `npm --prefix frontend run lint`: **`PASS (0 errors)`**
- `npm --prefix frontend run build`: **`exit 0`, 10/10 pages prerendered static** *(second run after Next.js security upgrade nudge; `package.json` and `package-lock.json` untouched)*

---

## Milestone 2 — Backend Artifact APIs (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — All 8 read-only FastAPI endpoints implemented, tested, and verified. **Zero frontend files touched; zero frozen artifacts modified; stopped before Milestone 3.**

### 1. Endpoints Created (Checked for Non-Duplication Against Existing Routes)

| # | Method & Path | Source Artifact(s) | Key Capabilities |
| :-: | :--- | :--- | :--- |
| 1 | `GET /api/research/decision-curves` | `reports/decision_threshold_analysis.csv` (297 rows), `reports/cost_analysis.csv` (91 rows), `paper/final/repro/frozen_model_rescoring.json` | Optional `?cost_ratio=5:1\|10:1\|20:1`, optimal operating points, risk bands (val + test), explicit assumed-scenario disclosure & threshold convention (`p >= τ` → flag/reject). |
| 2 | `GET /api/research/experiments` | `reports/experiment_registry.csv` (32 completed runs), `reports/ablation_results.csv` (13 rows), `reports/e5_shap_stability.csv` (2 rows) | Filters (`experiment_name`, `model_name`, `status`), pagination (`limit`, `offset`), status counts. |
| 3 | `GET /api/research/subgroups` | `reports/subgroup_analysis.csv` (8 rows), `paper/final/repro/subgroup_flag_rates_validation.json` | Optional `?dimension=` filter, 95% bootstrap CIs, population share, flag rate & FPR at `τ=0.16`, `NA` preserved for `Unknown / Missing` (`N=1`), explicit non-certification fairness disclaimer. |
| 4 | `GET /api/data/pipeline-metrics` | `reports/bronze/ingestion_summary.json`, `reports/silver/cleaning_summary.json`, `reports/gold/join_audit.json`, `configs/spark.yaml` | Table-wise Bronze metrics, Silver cleaning totals, Gold 10-join integrity, local Spark config (`local[*]`, redacting `java_home` / `hadoop_home` paths). |
| 5 | `GET /api/data/dictionary` | `reports/feature_family_reconciliation.csv` (256 rows), `numeric_features.txt` (240), `categorical_features.txt` (16), `api/app/core/feature_labels.py` | Search (`q`), filters (`feature_family`, `source_table`, `data_type`), pagination (`limit`, `offset`), marks uncurated descriptions honestly as `requires_documentation`. |
| 6 | `GET /api/predictions/history` | `artifacts/predictions/prediction_log.jsonl` | Paginated (`limit`, `offset`), filtered (`inference_type`, `risk_tier`, `q`), newest-first audit trail using strict `_recent_view()` classification; preserves duplicate IDs as distinct events; counts malformed lines skipped. |
| 7 | `GET /api/model/card` | `MODEL_CARD_PATH` (`artifacts/models/model_card.json`) + `split_report.json`, `subgroup_analysis.csv`, `model_comparison.csv`, `phase11_calibration_metadata.json`, `frozen_model_rescoring.json` | Absolute local filesystem paths redacted; returns hash-anchored 5-item `evidence_ledger`. |
| 8 | `GET /api/model/calibration-bins` | `frozen_model_curves.json`, `frozen_model_rescoring.json`, `reports/calibration_comparison.csv` | Empirical reliability bins (`mean_predicted`, `observed_rate`, `count`, `abs_gap`), matching `ece`, `brier_score`, `log_loss`, and historical calibration comparison rows. |

### 2. Files Created / Modified
- **Created:**
  - `api/app/schemas/artifacts.py`
  - `api/app/services/artifact_service.py`
  - `api/app/routes/data.py`
  - `tests/test_milestone2_artifact_apis.py`
- **Modified:**
  - `api/app/core/config.py` (added artifact path constants)
  - `api/app/routes/__init__.py` (exported `data_router`)
  - `api/app/main.py` (mounted `data_router`)
  - `api/app/routes/research.py` (added 3 routes)
  - `api/app/routes/predictions.py` (added `/history`)
  - `api/app/routes/model.py` (added `/card` and `/calibration-bins`)

### 3. Test Results
- `pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -v`: **`47 passed, 1 warning in 15.32s`** (all 37 prior tests + 10 new Milestone 2 test functions including missing-artifact `404` and malformed-JSON `500` checks).

### 4. Remaining Issues (Not Started — Scheduled for Later Milestones)
- Frontend integration for existing pages (`/data-pipeline` & `/research-insights`) → **Milestone 3**.
- New frontend pages: `/decision-analysis` (M4), `/experiments` (M5), `/fairness-audit` (M6), `/prediction-history` + Feature Dictionary + Model Card/Evidence Ledger + Calibration Explorer (M7).
- `model_card.json` still contains historical contradictions (`D5`/`D6` — protected-feature statement, mixed test metrics, in-sample E7 findings) served transparently as-is until **Milestone 8** documentation reconciliation.
- Transitive/local `next@16.4.4` security upgrade remains unapplied pending user decision.

---

## Milestone 3 — Existing Frontend Integration (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — All 7 existing routes integrated with the Milestone 2 FastAPI artifact APIs; zero new pages created; zero frozen artifacts modified; stopped before Milestone 4.

### 1. Pages & APIs Integrated
- **`frontend/types/index.ts` & `frontend/lib/api.ts`:** Added typed interfaces and client helpers reusing the existing `getJson` client (no duplicated clients, no hardcoded localhost URLs in components) for all 8 Milestone 2 endpoints.
- **`/` (Dashboard) & `Header.tsx`:** Preserved repaired `DefaultRateProfile`, global SHAP `TopRiskFactors`, KPI `ROC-AUC`, and `RecentPredictions` provenance badges; connected `Header.tsx` bell Notifications dropdown to `GET /api/predictions/history?limit=5` (displaying live total count + provenance tag + `?id=` deep link for genuine model predictions).
- **`/data-pipeline`:** Connected to `GET /api/data/pipeline-metrics` and `GET /api/data/dictionary?limit=1`. Replaced all remaining hardcoded values with live Bronze/Silver/Gold statistics, Spark `local[*]` note, live 8-family feature counts (summing to 256), and a live **Bronze Table Ingestion Summary** table (all 8 tables).
- **`/model-performance`:** Preserved locked Validation vs Test (Historical) variant alignment (`GET /api/model/curves` + `GET /api/research/metrics`), and integrated `GET /api/model/calibration-bins` to display a live **Empirical Calibration Bins** table matching the exact active configuration & split (9 bins summing to `46,127`).
- **`/research-insights`:** Connected to `GET /api/project/overview`, `GET /api/research/metrics`, `GET /api/research/experiments`, `GET /api/research/subgroups`, `GET /api/research/decision-curves`, and `GET /api/model/curves`. Replaced ALL hardcoded research numbers (`0.7881`, `0.7796`, `0.7482`, `+1.29%`, `Loan Amount 0.076`, `240 features`, `Kendall's tau > 0.88`, synthetic multi-ROC SVG) across Overview, Methodology, and Findings tabs; added live **E4 Cost-Sensitive Operating Points** and **E7 Exploratory Subgroup Audit** (95% CIs + non-certification disclaimer) tables.
- **`/check-risk` & `/understand-results`:** Preserved Milestone 1 genuine inference, strict 422 heuristic validation, `?id=` loading, and exact TreeSHAP integration untouched.
- **`/about`:** Preserved corrected tech stack, dataset counts, and author names.

### 2. Files Modified
- `frontend/types/index.ts`, `frontend/lib/api.ts`, `frontend/components/layout/Header.tsx`
- `frontend/app/data-pipeline/page.tsx`, `frontend/components/data-pipeline/{PipelineKpiRow,DatasetOverviewCard,DataQualityCard,FeatureCategoriesCard}.tsx`
- `frontend/app/model-performance/page.tsx`
- `frontend/app/research-insights/page.tsx`, `frontend/components/research-insights/{KeyFindingsRow,ModelComparisonResearchCard,ReadResearchCard}.tsx`, `frontend/components/research-insights/methodology/DatasetSetupCard.tsx`, `frontend/components/research-insights/findings/{FindingsKpiRow,ModelComparisonTestCard,MultiRocCurveCard,FeatureImportanceShapCard,FindingsKeyInsightsCard}.tsx`

### 3. Tests & Build Results
- `tsc -p frontend/tsconfig.json --noEmit`: **`PASS (0 errors)`**
- `npm --prefix frontend run lint`: **`PASS (0 errors)`**
- `npm --prefix frontend run build`: **`exit 0`, 10/10 pages prerendered static** *(second run after Next.js security upgrade nudge; no dependencies modified)*
- `pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q`: **`47 passed, 1 warning in 17.41s`**
- Frontend JS unit test runner: none configured in `frontend/package.json` (`dev`, `build`, `start`, `lint` only — verified via TypeScript, ESLint, production build, and live browser testing).

### 4. Browser Verification (1440×900, Live Fresh Servers)
- **All 7/7 routes PASS** with **0 console errors** and **0 HTTP ≥ 400 errors** across `/`, `/data-pipeline`, `/model-performance`, `/research-insights` (Overview, Methodology, Findings), `/check-risk?id=100002`, `/understand-results?id=100339`, and `/about`.
- Host-verified screenshot: `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/dc5ffa55-3266-45d2-91c2-ff16e673c5fd/final_step_22.png`.

### 5. Remaining Items (Scheduled for Milestones 4–9)
- Dedicated new pages not yet built: `/decision-analysis` (M4), `/experiments` (M5), `/fairness-audit` (M6), `/prediction-history` + searchable Feature Dictionary + Model Card & Evidence Ledger (M7).
- Minor cosmetic quirk retained on `/check-risk` (`Employment Type` `<select>` shows native arrow beside custom chevron in Windows Chromium).
- `model_card.json` & `D2`–`D15` report/README reconciliation (M8).
- `next@16.4.4` security upgrade advisory remains deferred pending user approval.

---

## Milestone 4 — Decision & Cost Intelligence (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — New `/decision-analysis` route built and verified against live `GET /api/research/decision-curves` backend artifacts; zero frozen artifacts modified; stopped before Milestone 5.

### 1. Files Created & Modified
- **Created:** `frontend/app/decision-analysis/page.tsx` (implements Sections A–E using the existing typed `fetchDecisionCurves()` client from `frontend/lib/api.ts`).
- **Modified:** `frontend/components/layout/nav.ts` (added `{ name: "Decision Analysis", href: "/decision-analysis", icon: Scale }` to `NAV_ITEMS`).

### 2. Implemented Sections & Scientific Safeguards
- **Disclosure Banner:** Explicitly states that `5:1`, `10:1`, and `20:1` FN:FP cost ratios are assumed academic decision-theoretic scenarios (not real-world lender costs), `TARGET=1 (Loan Default)` is the positive class, `p >= threshold` flags/rejects applicants, and Validation vs Test (Historical Access) partitions are strictly separated.
- **Section C — Cost-Sensitive Scenario Cards:** Selectable `5:1` (`τ* = 0.16`, min cost `0.3114`), `10:1` (`τ* = 0.09`, min cost `0.4847`), and `20:1` (`τ* = 0.06`, min cost `0.6607`) cards.
- **Section A — Decision Threshold Explorer:** Range slider (`0.01–0.99`, step `0.01`) snapping strictly to exact precomputed backend rows (99 thresholds per ratio, zero interpolation), displaying Precision, Recall, F1, Specificity, Cost/Applicant, Total Relative Cost, Approval Rate, Flag/Reject Rate, delta vs `τ*`, and a **Jump to Optimal `τ*`** button.
- **Section B — Dynamic Confusion Matrix:** Exact `TN`, `FP`, `FN`, `TP` counts with share of `N = 46,127`, explicit cost weights (`0`, `1× FP`, `c_fn× FN`), and formula footer `({c_fn} × FN + {c_fp} × FP) / 46,127`.
- **Section D — Threshold Comparison Curves (Plotly):** Interactive **Cost per Applicant Curve** (with optimal `τ*` star and active `τ` red dot/dashed line) and **Precision, Recall & F1 Across Thresholds** chart.
- **Section E — Risk Band Analysis:** Separate **Validation Split** and **Test Split (Historical Access)** tables for the served Phase 11 OOF calibrator (`LOW [0.00, 0.09)`, `MEDIUM [0.09, 0.25)`, `HIGH [0.25, 1.00]`) with programmatic `isStrictlyMonotonic()` verification before displaying `"Strictly Monotonic Verified"`.
- **Minor fix during verification:** Removed redundant `(N=46,127)` from `RiskBandTable` subtitle so it renders cleanly as `Phase 11 OOF calibrator · Total N=46,127`.

### 3. Tests, Typecheck, Lint & Build Results
- `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit`: **`PASS (0 errors)`**
- `npm --prefix frontend run lint`: **`PASS (0 errors, 0 warnings)`** (re-verified after subtitle edit)
- `npm --prefix frontend run build`: **`exit 0`, 11/11 static pages prerendered** including `/decision-analysis` *(first run hit the `next@16.4.4` `SecurityFatalError` upgrade nudge; second run succeeded with no dependency changes)*
- `venv\Scripts\python -m pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q`: **`47 passed, 1 warning in 14.84s`** (`StarletteDeprecationWarning` unchanged)

### 4. Browser Verification (Live Servers, 1440×900 + Responsive)
- **Page & Sidebar:** Loaded HTTP 200 with no stuck spinner; `Decision Analysis` active (`aria-current="page"`); all 8 navigation items present.
- **Default `5:1` Check:** `τ = 0.16`, Cost/app `0.3114`, Recall `46.8%`, Precision `28.1%`, Flag Rate `13.5%`, Confusion Matrix `TN=37,944 / FP=4,459 / FN=1,981 / TP=1,743` (sum `46,127`), `"At minimum cost"`, both Plotly charts rendered cleanly.
- **Cost Ratio Switching:** `10:1` → `τ=0.09`, cost `0.4847`, `TN=31,854 / FP=10,549 / FN=1,181 / TP=2,543`; `20:1` → `τ=0.06`, cost `0.6607`, `TN=25,928 / FP=16,475 / FN=700 / TP=3,024`; reset back to `5:1`.
- **Slider & Jump Button:** Setting `#threshold-slider` to `0.50` updated UI to `τ=0.50`, cost `0.3857`, `TN=42,267 / FP=136 / FN=3,531 / TP=193`, `+0.34` threshold, `+0.0743 extra cost/applicant`; **Jump to Optimal `τ* (0.16)`** reset cleanly.
- **Risk Band Tables:** Both Validation (`32,537` at `3.51%`, `10,562` at `14.32%`, `3,028` at `35.37%`) and Test Historical (`32,759` at `3.47%`, `10,551` at `15.07%`, `2,817` at `35.43%`) displayed separately with `"Strictly Monotonic Verified"` and `Total N=46,127` (no duplicate N label).
- **Responsive Checks:** `768×1024` and `390×844` had **zero page-level horizontal overflow**; Risk Band tables scroll horizontally inside contained wrappers at `390px`.
- **Network & Console:** `0` HTTP ≥ 400 errors across 50 requests; `0` console errors on clean load, chart render, and ratio card interactions. *(One transient Playwright `.fill('0.5')` artifact error: `IndexSizeError: Failed to execute 'setEnd' on 'Range'` during automated range-input fill.)*
- **Host-Verified Screenshot:** `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/0f1324e9-52b4-462f-892a-042d704ea24b/final_step_17.png` (visually inspected).

### 5. Remaining Issues & Next Milestones
- Minor cosmetic polish (non-blocking): `τ* = 0.xx` pill badges wrap to two lines at `768px` width; `Employment Type` `<select>` native arrow on Windows Chromium (`/check-risk`); minor truncation on `/about` Tech Stack cards.
- Upcoming milestones (not started — awaiting approval): `/experiments` (M5), `/fairness-audit` (M6), supporting views (M7), documentation reconciliation including `model_card.json` `D5`/`D6` (M8), Review 3 & paper readiness (M9), final QA (M10).
- `next@16.4.4` security upgrade remains unapplied pending user approval.

---

## Milestone 5 — Experiment Explorer (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — New `/experiments` route built and verified against live `GET /api/research/experiments` artifacts (`experiment_registry.csv`, `ablation_results.csv`, `e5_shap_stability.csv`); zero historical experiment files modified; zero experiments rerun; stopped before Milestone 6.

### 1. Files Created & Modified
- **Created:** `frontend/app/experiments/page.tsx` (uses the existing typed `fetchExperiments({ limit: 100 })` client from `frontend/lib/api.ts`).
- **Modified:** `frontend/components/layout/nav.ts` (added `{ name: "Experiments", href: "/experiments", icon: ClipboardList }` to `NAV_ITEMS`).

### 2. Implemented Sections & Scientific Safeguards
- **Evaluation-Split Comparability Notice:** Explicitly states that `experiment_registry.csv` contains no dedicated split column; split badges are inferred strictly from documented experiment families (`EVAL_Final_Holdout_Evaluation` = **Test Holdout, historical access**; `E1/E3/E4/E7` = **Validation Split***; `E5` = **5K Stability Panel**). Warns against comparing metrics across splits, calibration regimes (`uncalibrated` vs `isotonic_internal_train` vs `isotonic`), or metric types. Blank CSV cells (e.g., `imbalance_strategy` on 4 `E3_*_None` runs) and absent scalar metrics (on E5) render verbatim as `—`.
- **KPI Summary Row:** Dynamically derived from live payload — `32` Total Registry Runs (not stale `33`), `32 Completed / 0 Failed or Incomplete`, `20` named configs across `6` model variants, `30 Val · 1 5K Panel · 1 Test`, reproducibility metadata (`Seed 42 · 4c406b65, 72e6a924`).
- **Interactive Experiment Registry Table:** Search + Family (`E1`, `E3`, `E4`, `E5`, `E7`, `EVAL`), Model, Split Scope, and Status (explicitly exposing `COMPLETED`, `FAILED`, `INCOMPLETE`) filters; dynamic **Mixed splits visible** warning banner when multiple splits appear simultaneously; expandable row drawer showing verbatim full `git_commit`, UTC timestamp, `random_seed`, blank-cell notes, and every recorded non-null `metric_*` value.
- **E1 — Feature-Family Ablation (Validation Split):** Toggleable **Incremental** (7 rows), **Leave-One-Out** (7 rows), and **All 13** views with a Plotly horizontal bar chart including 95% bootstrap CI error bars (`roc_auc_ci_lower`–`roc_auc_ci_upper`) and detailed delta/log-loss/Brier/fit-time table.
- **E5 — SHAP Explanation Stability (5K Panel):** Plotly grouped bar chart + side-by-side cards comparing **Standard XGBoost** (`τ = 0.7182`, Top-10 `86.29%`, band churn `10.39%`, retention `94.8% / 76.5% / 75.0%`) vs **SMOTE XGBoost** (`τ = 0.4845`, Top-10 `45.33%`, band churn `36.79%`, retention `49.4% / 38.6% / 77.9%`).
- **Honest Scope Footer:** Links directly to `/model-performance` (`E2`) via `next/link`, notes `E6`/`E8–E9` are absent from `experiment_registry.csv`, flags historical `E7` registry `0.7915` vs `subgroup_analysis.csv` `0.7909` verbatim for Milestone 8 reconciliation, and prints exact `sources`.

### 3. Tests, Typecheck, Lint & Build Results
- `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit`: **`PASS (0 errors)`**
- `npm --prefix frontend run lint`: **`PASS (0 errors, 0 warnings)`**
- `npm --prefix frontend run build`: **`exit 0`, 12/12 static pages prerendered** including `/experiments` *(first run hit the `next@16.4.4` `SecurityFatalError` upgrade nudge; retry succeeded with no dependency changes)*
- `venv\Scripts\python -m pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q`: **`47 passed, 1 warning in 4.74s`**

### 4. Browser Verification (Live Servers, 1440×900 + Responsive)
- **Page & Sidebar:** HTTP 200, no stuck spinner, `Experiments` active (`aria-current="page"`), all 9 nav items present.
- **Filters & Split Separation:** Verified initial `32 of 32` + mixed-split warning → `Test Holdout Only` (`1 of 32`, warning gone, expanded `EVAL_Frozen_Test_Calibrated_Finalist` shows `0.788300 / 0.269200 / 0.066100` & commit `72e6a9242dee98905984ccf5c1c8308c37979b69`) → `Status = FAILED` (`0 of 32`, honest empty state) → `Family = E3` (`13 of 32`, `E3_A1_LR_None` displays `Imb: —` verbatim) → `Reset Filters` (`32 of 32`).
- **E1 Ablation & E5 Stability:** Verified Plotly charts & tables across `Incremental` (7), `Leave-One-Out` (7), and `All 13` tabs, plus exact Standard vs SMOTE E5 values.
- **Responsive Checks:** `768×1024` and `390×844` had **zero page-level horizontal overflow**; wide tables scroll inside contained wrappers.
- **Network & Console:** **`0` console errors** and **`0` HTTP ≥ 400 errors** across 43 requests.
- **Host-Verified Screenshot:** `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/6cf1b843-bdd1-440e-9027-9eafff31fccd/final_step_18.png` (visually inspected).

### 5. Tracked Open Items & Audit Conditions (User Review — Approved)
- **Audit condition #1 — Inferred split labels:** `experiment_registry.csv` contains no dedicated split column. Keep the asterisk (`Validation Split*`) and disclosure; do NOT describe the 30 family-grouped runs as independently confirmed validation experiments unless verified per-run metadata exists.
- **Audit condition #2 — E7 ROC-AUC discrepancy (`0.7915` vs `0.7909`):** `experiment_registry.csv` (`E7_Subgroup_Audit_Validation`) records `0.7915`, while `reports/subgroup_analysis.csv` reports `0.7909` overall. Both values must remain visible with a warning; neither may silently replace the other until reconciled in **Milestone 8**.
- **M1 model/calibrator/split consistency audit (OPEN — logged, not yet resolved):** Final audit (M10) must explicitly verify and tabulate the exact model, calibrator, and split behind every displayed metric across `/model-performance`, `/decision-analysis`, `/experiments`, and `/research-insights`.
- **Next.js `16.4.4` security upgrade (OPEN):** NOT modified in the current checkout; must be inspected & tested in a separate Git worktree before applying.
- **Upcoming milestones (not started — awaiting approval):** `/fairness-audit` (M6), supporting views (M7), documentation reconciliation including `model_card.json` `D5`/`D6` & `E7` `0.7915` vs `0.7909` (M8), Review 3 & paper readiness (M9), final QA & worktree security upgrade check (M10).

---

## Milestone 6 — Fairness & Subgroup Audit (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — New `/fairness-audit` route built and verified against live `GET /api/research/subgroups` (+ live `E7` registry cross-check via `GET /api/research/experiments`); zero frozen artifacts modified; stopped before Milestone 7.

### 1. Files Created & Modified
- **Created:** `frontend/app/fairness-audit/page.tsx` (uses existing typed `fetchSubgroups()` and `fetchExperiments()` clients from `frontend/lib/api.ts`).
- **Modified:** `frontend/components/layout/nav.ts` (added `{ name: "Fairness Audit", href: "/fairness-audit", icon: Users }` — neutral demographic icon, avoiding certification-implying shield icons).

### 2. API Fields & Source Artifacts Verified
- **Endpoints:** `GET /api/research/subgroups` + `GET /api/research/experiments?experiment_name=E7_Subgroup_Performance_Audit`
- **Sources:** `reports/subgroup_analysis.csv` (8 rows), `paper/final/repro/subgroup_flag_rates_validation.json`, `reports/experiment_registry.csv` (E7 discrepancy check).
- **Methodology confirmed from `src/evaluation/subgroup.py`:** Validation split (`val_indices.parquet`, `N = 46,127`, `3,724` defaults, `8.07%`), served Phase 11 OOF isotonic calibrator (`phase11_independent_calibrator.joblib`), operating threshold `τ = 0.16`, paired percentile bootstrap (`B = 1,000` resamples with replacement, `seed = 42`, `α = 0.05`, unclamped 2.5th–97.5th percentiles, skipping single-class resamples).
- **Subgroup Values Verified Live:**
  - `Overall` (`Full Population`): `N=46,127`, defaults `3,724` (`8.07%`), ROC-AUC `0.7909 [0.7828, 0.7984]`, PR-AUC `0.2853 [0.2710, 0.2984]`, Brier `0.065424`, ECE `0.004168`, Prec@0.16 `28.5%`, Recall@0.16 `46.2%`, Flag@0.16 `13.1%`, FPR@0.16 `10.2%`.
  - `Gender`: `Female (F)` (`N=30,268`, `65.62%`, defaults `2,185` / `7.22%`, ROC-AUC `0.7965`, Flag `10.3%`, FPR `7.9%`); `Male (M)` (`N=15,858`, `34.38%`, defaults `1,539` / `9.70%`, ROC-AUC `0.7763`, Flag `18.4%`, FPR `14.7%`); **`Unknown / Missing`** (`N=1`, `0.00%`, `0` defaults — retained verbatim with `N=1 · Unreliable` badge, undefined ROC-AUC/PR-AUC/Recall/Flag/FPR).
  - `Age Band`: `Under 25` (`N=1,838`, `3.98%`, `228` defaults / `12.40%`, ROC-AUC `0.7403`, Flag `26.0%`, FPR `22.0%`, small-share badge); `25-40` (`N=17,354`, `37.62%`, `1,734` / `9.99%`, `0.7840`); `40-55` (`N=16,636`, `36.07%`, `1,223` / `7.35%`, `0.7953`); `55 and above` (`N=10,299`, `22.33%`, `539` / `5.23%`, `0.7682`).
  - **Descriptive Comparisons (defined validation cohorts only):** Male minus Female `Δ ROC-AUC -0.0202`, `Δ Base Default +2.48 pp`, `Δ Flag +8.08 pp`, `Δ FPR +6.82 pp`, `Δ Recall +11.10 pp`, `Δ ECE +0.00524`; Age Band spread ROC-AUC `0.0550` (`0.7403–0.7953`), Default `7.17 pp` (`5.23%–12.40%`), Flag `21.01 pp` (`5.0%–26.0%`), Recall `26.75 pp` (`27.6%–54.4%`).

### 3. Scientific Safeguards Implemented
- **Exploratory Audit Disclaimer:** Explicitly discloses no fairness certification, legal compliance, disparate-impact clearance, or causal claim; notes `CODE_GENDER` and `DAYS_BIRTH` are active model inputs; Validation split only (no test-split subgroup metrics mixed in).
- **E7 Discrepancy Banner (live from APIs):** Displays both `reports/subgroup_analysis.csv` (`0.7909`) and `reports/experiment_registry.csv` (`0.7915`) verbatim until Milestone 8 reconciliation.
- **ECE Finite-Sample Bootstrap Note:** Explains why `Under 25` point ECE (`0.006265`, rounded `0.00627` in CSV string / `0.00626` via JS half-to-even `toFixed(5)`) falls below its percentile CI lower bound (`0.00753`).
- **Single-Class Retention:** `Unknown / Missing (N=1)` retained in the Gender table (never discarded), excluded from bar plots and pairwise deltas with explicit explanation.

### 4. Tests, Typecheck, Lint & Build Results
- `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit`: **`PASS (0 errors)`**
- `npm --prefix frontend run lint`: **`PASS (0 errors, 0 warnings)`**
- `npm --prefix frontend run build`: **`exit 0`, 13/13 static pages prerendered** including `/fairness-audit` *(first run hit the `next@16.4.4` `SecurityFatalError` upgrade nudge; retry succeeded with no dependency changes)*
- `venv\Scripts\python -m pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q`: **`47 passed, 1 warning in 15.25s`**

### 5. Browser Verification (Live Servers, 1440×900 + Responsive)
- **All sections A–E verified** against live API & CSV values with **0 console errors** and **0 HTTP ≥ 400 errors**.
- **Responsive (`768×1024`, `390×844`):** Zero page-level horizontal overflow; wide tables scroll inside contained `overflow-x-auto` wrappers; all 4 Plotly charts fit cleanly.
- **Host-Verified Screenshot:** `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/b1d1af6e-1d89-4bb6-b8d3-d46df703607e/final_step_7.png` (visually inspected).

### 6. Known Unresolved Items (Tracked)
- Minor formatting inconsistency noted on `Under 25` ECE: JS `toFixed(5)` displays `0.00626*` for `0.006265` while the footnote text states `0.00627` (matching `ece_ci` string in CSV) — non-blocking, easy polish in M7.
- `E7` ROC-AUC discrepancy (`0.7915` registry vs `0.7909` `subgroup_analysis.csv`) remains open for M8 reconciliation.
- `M1` model/calibrator/split consistency audit remains open for M10.
- `next@16.4.4` security upgrade remains untouched in the current checkout pending separate Git worktree inspection.
- Upcoming milestones (not started — awaiting approval): Supporting views (M7), docs/`model_card.json` reconciliation (M8), Review 3 & paper readiness (M9), final QA (M10).

---

## Milestone 7 — Supporting Views & UI Polish (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — All four supporting views (`/prediction-history`, `/feature-dictionary`, `/model-card`, `/calibration`) built and verified against live backend APIs, plus targeted UI polish fixes; zero frozen artifacts modified; stopped before Milestone 8.

### 1. Files Created & Modified
- **Created:**
  - `frontend/app/prediction-history/page.tsx` (`GET /api/predictions/history`)
  - `frontend/app/feature-dictionary/page.tsx` (`GET /api/data/dictionary`)
  - `frontend/app/model-card/page.tsx` (`GET /api/model/card`)
  - `frontend/app/calibration/page.tsx` (`GET /api/model/calibration-bins`)
- **Modified:**
  - `frontend/components/layout/nav.ts` & `frontend/components/layout/SidebarNav.tsx` (added **Evidence & Audit** sidebar section containing all 4 supporting views)
  - `frontend/app/fairness-audit/page.tsx` (fixed `Under 25` ECE rounding discrepancy — table and footnote now both show exact `0.006265*`, explaining CSV string rounds to `0.00627`)
  - `frontend/app/decision-analysis/page.tsx` (`whitespace-nowrap shrink-0` on `τ*` badges at `768px`)
  - `frontend/components/check-risk/ApplicantDetailsForm.tsx` (removed duplicate custom `<ChevronDown>` arrow on Windows Chromium `<select>` + unused import)
  - `frontend/components/about/TechStackCard.tsx` (removed `truncate` and enabled clean wrapping so full stack strings display at `1440×900`)

### 2. Supporting Views & Scientific Safeguards
- **`/prediction-history`:** Paginated (`25/page`), filterable by provenance (`GENUINE_MODEL`, `ILLUSTRATIVE_ESTIMATE`, `SEEDED_SAMPLE`), risk band, and applicant ID (`q`). Displays live counts summing to total (`241` total: `83` genuine, `148` heuristic, `10` seeded during verification); clickable `/understand-results?id=...` SHAP links appear **only** on `GENUINE_MODEL` rows; discloses ephemeral local JSONL storage.
- **`/feature-dictionary`:** Searchable, paginated (`30/page`) catalog of all **256 active features** (`240` numeric + `16` categorical) with clickable family pills (`APP 147`, `PREV 25`, `CC 21`, `BURO 20`, `INST 16`, `POS 14`, `DERIVED 7`, `BURO_BAL 6`), source-table & data-type filters, active sensitive-attribute badges (`CODE_GENDER`, `DAYS_BIRTH`), and explicit **`Requires documentation`** pills for uncurated features (zero invented descriptions).
- **`/model-card`:** Surfaces the 4 unresolved `model_card.json` contradictions verbatim in a prominent red banner (calibration holdout `N=43,052` vs OOF `N=215,257`; test ROC-AUC/PR-AUC `0.789754 / 0.279038` vs `0.7883 / 0.2692` vs `0.7896 / 0.2734`; E7 `0.7928 / ECE 0` vs `0.7909 / 0.00417` vs `0.7915`; active `CODE_GENDER` & `DAYS_BIRTH`), displays the **5-row SHA-256 Evidence Ledger** with `Verified` badges, path-redaction notice, and separate raw `validation_performance` / `final_test_evaluation` panels.
- **`/calibration`:** Interactive Reliability Diagram + Applicant Count per Bin Plotly charts, empirical bin table (`sum = 46,127`), Validation vs Test (Historical) switcher, all **6 verified backend calibration variants** (`tuned_xgb_iso_oof`, `tuned_xgb_iso_val_fit`, `tuned_xgb`, `xgb_baseline`, `lgbm_baseline`, `lr_baseline`), explicit **low-ECE-alone warning**, **In-Sample Calibration Warning** on Validation for legacy val-fit, **Historical Access & Tie-Handling Note** on Test for legacy val-fit, and separate archived `calibration_comparison.csv` table.

### 3. Bug Caught & Fixed During Verification
- Initial browser pass caught a `model_key` mismatch on `/calibration` (`tuned_xgb_iso_valfit` / `tuned_xgb_raw` returned HTTP 404). Fixed to exact backend keys (`tuned_xgb_iso_val_fit`, `tuned_xgb`), expanded dropdown to all 6 verified backend variants, added Validation in-sample warning banner, rebuilt, restarted, and re-verified **0 HTTP ≥ 400 errors** across all 6 variants × Validation/Test.

### 4. Tests, Typecheck, Lint & Build Results
- `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit`: **`PASS (0 errors)`** *(re-verified after `/calibration` fix)*
- `npm --prefix frontend run lint`: **`PASS (0 errors, 0 warnings)`** *(re-verified after `/calibration` fix)*
- `npm --prefix frontend run build`: **`exit 0`, 17/17 static pages prerendered** *(first run hit `next@16.4.4` `SecurityFatalError` nudge; retry succeeded with no dependency changes)*
- `venv\Scripts\python -m pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q`: **`47 passed, 1 warning in 14.94s`**

### 5. Browser Verification & Host-Verified Screenshots
- All 4 new routes + all 4 UI polish fixes + `390×844` responsive overflow checks passed with **`0` console errors** and **`0` HTTP ≥ 400 errors** (after `/calibration` key fix).
- **Model Card Screenshot:** `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/9bae4b65-8b17-4ea5-a6ef-a8328c9de731/final_step_30.png` (visually inspected).
- **Calibration Explorer Screenshot:** `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/b681d60d-12a8-4cbc-9102-719ee18130bc/final_step_16.png` (visually inspected).

### 6. Still Open (Explicitly Tracked)
- **M6 Post-Review Polish (Applied & Verified):** Applied all 5 user-requested refinements on `/fairness-audit` — wider `min-w-[1160px]` horizontally scrollable baseline/subgroup tables with `#F2F6F3` high-contrast header, visible Plotly legends & larger axis labels (`11–12px`), explicit `Unknown / Missing (N=1)` undefined-metric breakdown on the `7 / 8` card, actionable E7 links to `/experiments` and `/model-card`, and stronger heading/container contrast. Re-verified `tsc` (0), `eslint` (0), `next build` (`17/17`), `0` console errors, `0` HTTP ≥ 400 errors across 50 requests. Screenshot: `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/3012e193-503b-457c-a5ad-74caa4956c35/final_step_8.png`.
- **M8 (Next — awaiting approval):** Reconcile `artifacts/models/model_card.json` (`D5`/`D6`), `E7` (`0.7909` vs `0.7915`), `D2`–`D15` research report mismatches, and root `README.md`.
- **M5 condition #1:** Inferred split labels on `/experiments` remain marked with `*` (`Validation Split*`).
- **M10:** Full M1 model/calibrator/split consistency audit across all views.
- **Next.js `16.4.4` security upgrade:** Still untouched in current checkout pending separate Git worktree inspection.

---

## Milestone 8 — Research Documentation & Evidence Reconciliation (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — Reconciled `artifacts/models/model_card.json` (and identical mirror `models/model_card.json`), non-destructive M8 Errata on `reports/phase11_final_report.md`, `reports/frozen_test_evaluation.md`, and `reports/shap_report.md`, root `README.md`, and `/model-card` UI banner; zero frozen `.joblib`/`.parquet`/`.csv` files modified; stopped before Milestone 9.

### 1. Deliverables Created & Modified
- **Created:**
  - `reports/implementation/M8_DISCREPANCY_MATRIX.md` (`D1`–`D18`, `D5a–c`, `D6a–c`, `D6-SF`, `E7-A–C`)
  - `reports/implementation/M8_REPORT_TRACEABILITY.md` (report-to-artifact traceability table)
  - `reports/implementation/M8_RECONCILIATION_REPORT.md` (forensic summary & unresolved register)
- **Modified:**
  - `artifacts/models/model_card.json` & `models/model_card.json` (byte-identical mirror, SHA-256 prefix `1edefe7396717041`)
  - `reports/phase11_final_report.md` (non-destructive M8 Errata block covering `D2`, `D3`, `D7` `169 passed`, `D6-SF` line 454 correction)
  - `reports/frozen_test_evaluation.md` (`D4` ECE `0.0022` → `0.004524` locked CSV / `0.004398` re-scored + Phase 8 Val-Fit label on §3 risk bands)
  - `reports/shap_report.md` (`D8` errata note citing exact Top-5 CSV ranks)
  - `README.md` (rewritten from stale Phase 0 / Streamlit to actual Spark `local[*]`, FastAPI, Next.js App Router, 256 features, 13 routes, local prototype disclosures)
  - `frontend/app/model-card/page.tsx` (updated banner to reflect M8-reconciled blocks vs. remaining unresolved `E7 0.7915` & `D12` tie-handling items)

### 2. Core Discrepancy Outcomes
- **D5 (Resolved — separated):** Legacy E3 in-memory holdout (`N=43,052`), legacy Phase 8 in-sample val-fit calibrator (`phase8_calibrated_model.joblib`, `N=46,127`), and served Phase 11 5-fold Stratified OOF calibrator (`phase11_independent_calibrator.joblib`, `N=215,257`, `0` val / `0` test rows) are now explicitly distinct.
- **D6 (Resolved — unmixed):** Pre-M8 `final_test_evaluation` spliced uncalibrated metrics with Phase 8 val-fit recall/precision. Separated into `uncalibrated_tuned_xgboost` (`0.789754 / 0.279038`), `phase8_val_fit_isotonic_legacy` (`0.788284 / 0.269181`, tie-handling note `0.788386 / 0.271461`), and `phase11_oof_isotonic_served_rescored` (`0.789643 / 0.273424`).
- **E7 (Two resolved, one EXPLICITLY UNRESOLVED):** Primary `subgroups_evaluated` now cites verified `reports/subgroup_analysis.csv` (`0.7909`, `ECE 0.004168`); stale in-sample Phase 8 val-fit values (`0.7928 / ECE 0.0`) moved verbatim to `legacy_phase8_in_sample_archive`; **`reports/experiment_registry.csv` row 32 (`0.7915 / 0.2831 / 0.0658`) remains UNRESOLVED** and retained verbatim (origin unverifiable from code/artifacts).
- **Sensitive Features (D6-SF — Resolved):** Explicit disclosure added in both `model_card.json` copies and `phase11_final_report.md` confirming `CODE_GENDER` (#2 SHAP) and `DAYS_BIRTH` are active features in the 256-feature frozen model.

### 3. Verification Results
- JSON parsing, required schema keys, mirror SHA-256 identity (`1edefe7396717041`), numerical cross-checks against CSV/JSON sources, doc path existence, and stale-claim scan on `README.md`: **`ALL PASSED`**
- Live `GET /api/model/card` check: confirmed reconciled metadata, local-path redaction, and `5/5` Evidence Ledger files verified.
- `git status --short` check for modified tracked `.joblib`/`.parquet`/`.csv`: **`[]` (zero modified frozen artifacts)**
- `venv\Scripts\python -m pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q`: **`47 passed, 1 warning in 5.66s`**
- `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit`: **`PASS (0 errors)`**
- `npm --prefix frontend run lint`: **`PASS (0 errors, 0 warnings)`**
- `npm --prefix frontend run build`: **`exit 0`, 17/17 static pages prerendered** *(first run hit `next@16.4.4` `SecurityFatalError` nudge; retry succeeded with no dependency changes)*

### 4. Still Open (Explicitly Tracked)
- **UNRESOLVED:** `E7_Subgroup_Audit_Validation` (`0.7915 / 0.2831 / 0.0658`) in `reports/experiment_registry.csv`
- **OPEN:** Inferred split labels (`*`) in `experiment_registry.csv` (no dedicated split column)
- **OPEN (D12):** Step-function tie-handling delta on Phase 8 val-fit test re-score
- **OPEN (M9 — next, awaiting approval):** Review 3 & paper submission missing human metadata (`D17`: faculty guide, registration numbers, ORCIDs, Colab URL, geotagged photo)
- **OPEN (M10):** Full M1 cross-page model/calibrator/split consistency verification & final QA
- **OPEN:** Next.js `16.4.4` security upgrade (separate Git worktree pending user choice)

---

## Milestone 9 — Review 3 & Research Paper Submission Readiness (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — Peer review, numerical audit (`251/251` checks passed), citation check (`68/68` resolved), reproducibility audit, and submission readiness verdict completed; **zero** frozen artifacts, CSVs, `.tex`, `.pdf`, or `.zip` files modified (since `pdflatex`/`bibtex` are not installed locally, two surgical Overleaf patches are documented verbatim instead); stopped before Milestone 10.

### 1. Deliverables Created
- `reports/implementation/M9_PEER_REVIEW.md` (16-area critical peer review, severity ratings, novelty assessment, two exact proposed `sec_discussion.tex` patches)
- `reports/implementation/M9_NUMERICAL_AUDIT.md` (`check_numbers.py` 251/0 verification, M8-aligned metric separation, stale/forbidden keyword scan)
- `reports/implementation/M9_REPRODUCIBILITY_AUDIT.md` (dependency lock vs Phase 11 runtime drift, seeds, splits, `repro/` package status, 4 flagged bibliography checks, missing metadata)
- `reports/implementation/M9_SUBMISSION_READINESS.md` (prioritized Critical/Major/Minor checklist & Review 3 placeholder inventory)

### 2. Verdict & Key Findings
- **Final Recommendation:** **Submission-ready after minor corrections** *(contingent on Critical pre-submission blockers).*
- **Automated Audits (Read-Only):**
  - `paper/final/repro/check_numbers.py . paper/final/repro paper/final/latex`: **`checks passed: 251 failed: 0`**
  - `refs.bib`: **`68` entries, `68` unique cited keys, `0` uncited, `0` missing keys**
  - Forbidden/stale scan (`3.4 GB`, `58,488,893`, `165`, `33,830`, `3,518`, `0.0084`, stale `0.0022`, `fairness certif`): **`0` stale hits**; all `blind test`/`causal`/`distributed`/`cluster`/`out-of-time` hits are explicit disclaimers or limitations.
- **Exact Critical Blockers Identified:**
  1. Uncommitted `paper/final/repro/` scripts & M1–M9 fixes contradict the public GitHub availability sentence in `sec_discussion.tex:62`.
  2. Two surgical Overleaf patches needed in `sec_discussion.tex:2` (`28` → `47` API tests + 13 routes) and `sec_discussion.tex:4` (note M8 model-card fix + explicitly disclose unresolved `E7` `0.7915` registry entry).
  3. Author & venue metadata (`D17`): target journal/template (currently generic `IEEEtran [journal]`), ORCIDs, corresponding-author footnote, faculty-guide decision, SRM email consent check, AI disclosure confirmation.
  4. Institutional similarity check (iThenticate / Turnitin; `3.5%` 8-gram overlap with unpublished V2 draft noted).
- **Major Checks:** Manually verify 4 un-fetched bib fields (`krishna2024`, `hardt2016`, `naeini2015`, `euaiact`), note `xgboost 3.1.1 / lightgbm 4.6.0` (Phase 11 runtime) vs `3.2.0 / 4.7.0` (`requirements.lock.txt`), and fill Review 3 amber placeholders (faculty guide, registration numbers, role split, verified Colab URL, post-review geotagged photo).
- **Preservation Check:** `git status --short` confirms **zero** modified tracked `.joblib`, `.parquet`, `.csv`, `.pdf`, `.zip`, `.tex`, or `.bib` files; `pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py -q` passed **`47 passed, 1 warning`**.

### 3. Carried Forward to Milestone 10 (Final QA — Awaiting Approval)
- Full **M1 cross-page metric-consistency audit** across all 13 dashboard routes.
- **Next.js `16.4.4` security upgrade** investigation in a separate Git worktree.
- Unresolved items retained verbatim: `E7` `0.7915` registry row, inferred experiment split labels (`*`), `D12` tie-handling delta, `D9` E5 off-diagonals, `D10` Silver duplicate-grain wording, `D13` E4 uncalibrated narrative.

---

## Milestone 10 — Final QA, Cross-Page Consistency & Release Readiness (COMPLETE)

**Date:** 2026-12-20  
**Status:** Complete — Final end-to-end audit across all 14 dashboard routes, 21 API checks, 92 backend tests, isolated Git worktree security upgrade (`next@16.5.3`), deployment readiness, and secret scan; **primary checkout untouched at `next@16.4.4`**; **zero** frozen artifacts modified; **no** commit, push, merge, or deployment executed.

### 1. Deliverables Created
- `reports/implementation/M10_CROSS_PAGE_CONSISTENCY_AUDIT.md` (M1 closure across all 14 routes)
- `reports/implementation/M10_END_TO_END_QA_REPORT.md` (pytest, tsc, eslint, build, API sweep, 14-route browser sweep)
- `reports/implementation/M10_SECURITY_ADVISORY_AUDIT.md` (`npm audit` breakdown, isolated worktree `next@16.5.3` test, secret scan)
- `reports/implementation/M10_DEPLOYMENT_READINESS.md` (`Dockerfile` missing `COPY configs` / `paper/final/repro` catch, hosting recommendation)
- `reports/implementation/M10_FINAL_RELEASE_CHECKLIST.md` (overall verdict & release gates)

### 2. Key Verification Results
- **Backend pytest suite (API + M2 + Phase 10/11):** **`92 passed, 16 warnings in 29.13s`**
- **Live API sweep (`19` GET + `2` POST):** All passed; `/api/health/ready` (`checksums_verified: true`, `256` features, `16` categoricals); `/api/applicants/100339/score` (`0.0154`, `LOW`, `GENUINE_MODEL`, `GENUINE_TREESHAP`); `POST /api/applicants/predict-risk` (`ILLUSTRATIVE_HEURISTIC`, `is_genuine: False`); malformed POST (`HTTP 422`); invalid ID (`HTTP 404`).
- **14-route browser sweep (`1440×900`):** **`14 / 14` PASS**, **`0` console errors**, **`0` unexpected HTTP ≥ 400** (1 expected `404` on intentional `/understand-results?id=999999999` error test).
- **Host-verified final screenshot:** `C:/Users/ACER/.gemini/antigravity/brain/12fb898d-b393-4bdc-8ded-c8d6bccc2fd5/browser_evidence/e21db437-dc31-4070-81cc-6d24dd2ff416/final_step_43.png` (visually inspected).
- **Secret scan:** **`0` hits**.
- **Isolated worktree security test (`C:\Users\ACER\AppData\Local\Temp\creditlens_next_sec_wt`):** `next@16.5.3` + `eslint-config-next@16.5.3` cleared ALL 7 `next` advisories (`INSTALL=0`, `TSC=0`, `LINT=0`, `BUILD=0` `17/17` static pages in `1,214 ms`, 0 warnings). Primary checkout remains untouched at `16.4.4`; remaining 8 advisories are dev-only ESLint toolchain (`cross-spawn` critical, `minimatch`, `@typescript-eslint/*`).
- **Deployment blocker caught:** `Dockerfile` is missing `COPY --chown=user:user configs /app/configs` and `COPY --chown=user:user paper/final/repro /app/paper/final/repro` (required by 6 Milestone 2 endpoints).

### 3. Overall Release Verdict
- **Controlled Local Academic Demo:** **READY**
- **Public Production Deployment:** **NOT READY** (requires `Dockerfile` COPY fix, `next@16.5.3` merge approval, JSONL persistence plan, auth/rate limiting)
- **Research Paper Submission:** **Submission-ready after minor corrections** (per M9 checklist: commit `repro/`, 2 `sec_discussion.tex` Overleaf patches, author/venue/bib/Turnitin checks).

---

## Deployment Readiness Execution (One-Shot) — Complete (`LOCAL DOCKER READY`)

**Date:** 2026-12-21  
**Status:** Complete — **no** commit, push, merge, or public deployment executed.

- **Security & Dependencies:** Upgraded primary checkout `next` & `eslint-config-next` to exact `16.5.3` (`npm audit --omit=dev`: **`0` vulnerabilities**; `tsc=0`, `eslint=0`, `next build` `17/17` exit `0`, zero `SecurityFatalError`). Switched `api/requirements-production.txt` to CPU-only **`xgboost-cpu==3.2.0`** and removed unused `httpx`. Secret scan: **`0` leaks**.
- **API Hardening:** Added `api/app/core/security.py` (security headers, 64 KB body limit, per-IP sliding-window rate limiter, optional `X-API-Key`), tightened CORS, disabled `/api/applicants/sample` (`410 Gone`), bounded `sk_id_curr`, sanitized error responses, and fixed thread-safe bounded JSONL logging (`ephemeral: true` disclosed).
- **Docker Container Verified & Benchmarked (`creditlens-api:release-candidate`):** Fixed missing `configs/spark.yaml` and `paper/final/repro/*.json` copies; excluded raw data, non-deployed models, dev logs, and report binaries. Image **`1.42 GB`**, UID `1000`, boot→health **`2,026 ms`**, model load **`594 ms`**, idle RAM **`648.7 MiB`**, peak RAM **`1.487 GiB`** (5× concurrent inference), median warm inference+SHAP **`236.1 ms`**.
- **End-to-End Verification:** `124` backend tests green (`11/11` in `test_security_and_deployment.py` after subprocess `pyspark` isolation fix); `18/18` GET endpoints HTTP `200` inside Linux Docker; **`14/14` Next.js `16.5.3` routes PASS** against live Docker backend (`0` console errors, `0` unexpected HTTP ≥ 400).
- **Deliverables:** `DEPLOYMENT_READINESS_REPORT.md`, `DOCKER_VALIDATION_REPORT.md`, `API_SECURITY_REMEDIATION.md`, `HOSTING_ARCHITECTURE_DECISION.md`, `DEPLOYMENT_GUIDE.md`, `frontend/vercel.json`, `render.yaml`, updated `Dockerfile`/`.dockerignore`/`.env.example`.
- **Verdict:** **`LOCAL DOCKER READY`** (recommended public host: **Vercel Hobby + Google Cloud Run `2 GiB`**, awaiting user account authorization/push).
