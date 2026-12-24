<div align="center">

![CreditLens — Explainable Loan Default Prediction](header.svg)

<p>
  <a href="https://creditlens-gilt-gamma.vercel.app/"><img src="https://img.shields.io/badge/Live%20Demo-Vercel-0F5132?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo"/></a>
  <a href="https://creditlens-api-k3va.onrender.com/docs"><img src="https://img.shields.io/badge/API%20Docs-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="API Docs"/></a>
  <img src="https://img.shields.io/badge/Next.js-16.5.3-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16"/>
  <img src="https://img.shields.io/badge/XGBoost-CPU%203.2-15803D?style=for-the-badge" alt="XGBoost"/>
  <img src="https://img.shields.io/badge/PySpark-3.5-E25A1C?style=for-the-badge&logo=apachespark&logoColor=white" alt="PySpark"/>
  <img src="https://img.shields.io/badge/Docker-512MB%20Free%20Tier-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker"/>
</p>

<p><strong>An end-to-end, explainable loan default prediction platform turning 58.5M relational records into calibrated risk scores, TreeSHAP attributions, cost-sensitive thresholds, and exploratory fairness audits — live at <code>$0/month</code>.</strong></p>

<p>
  <a href="https://creditlens-gilt-gamma.vercel.app/">Live App</a> ·
  <a href="https://creditlens-api-k3va.onrender.com/docs">Swagger API</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="docs/DEPLOYMENT.md">Deployment</a> ·
  <a href="docs/SECURITY.md">Security</a> ·
  <a href="docs/RESEARCH_INTEGRITY.md">Research Integrity</a>
</p>

</div>

---

## Why CreditLens?

Most credit-risk demos stop at a single AUC number from a single CSV. **CreditLens** goes further:

- **Big Data ETL (`58.49M` rows → `256` features):** PySpark (`local[*]`) Bronze → Silver → Gold pipeline across all 8 Home Credit tables with aggregate-before-join logic and **0 row inflation**.
- **Calibrated Risk Scoring (`0.0042` ECE):** Frozen tuned XGBoost + 5-fold out-of-fold Isotonic Calibration (`0` validation/test rows leaked), SHA-256 verified on every API boot.
- **Honest Explainability & Audits:** Precomputed **TreeSHAP** log-odds attributions, cost-sensitive threshold explorer (`5:1`, `10:1`, `20:1`), experiment registry (`32` runs), and exploratory subgroup/fairness audit with 95% bootstrap CIs.
- **Real Provenance Separation:** Clearly separates **genuine 256-feature XGBoost + TreeSHAP** scores from the 6-input **illustrative heuristic** demo form — no fake fallbacks or synthetic charts.
- **`$0/month` Free-Tier Docker Engineering:** Optimized peak Linux container RAM by **84%** (`1.487 GiB` OOM → **`238.8 MiB`** under 5× concurrency) and halved median scoring latency (**`236 ms` → `115.8 ms`**) so the full backend runs free on **Render (512 MB RAM)** without a credit card.

> **Note:** Render's free tier sleeps after 15 minutes of inactivity — the first request after idle takes ~45–60 s to wake up.

---

## Architecture

```mermaid
flowchart LR
    subgraph ETL["Offline Big Data ETL (PySpark 3.5 local[*])"]
        R["8 Raw CSV Tables\n58.49M rows · 2.68 GB"] --> B["Bronze Parquet\nExplicit schemas"]
        B --> S["Silver Parquet\n22 cleaning & sentinel rules"]
        S --> G["Gold Feature Store\nAggregate-first · 256 features"]
    end

    subgraph ML["Frozen ML & XAI Artifacts"]
        G --> M["Tuned XGBoost\n+ OOF Isotonic Calibrator"]
        M --> SH["TreeSHAP Matrix\n46,127 × 256 log-odds"]
    end

    subgraph PROD["Live Production ($0/month)"]
        M --> API["FastAPI · Docker (512 MB)\nRender Free · Non-root UID 1000"]
        SH --> API
        API <-->|"HTTPS + CORS"| UI["Next.js 16.5.3 · Plotly\nVercel Hobby · 14 Routes"]
    end
```

---

## Key Results

*Metrics are kept strictly separated by evaluation split and calibrator configuration (see [`docs/RESEARCH_INTEGRITY.md`](docs/RESEARCH_INTEGRITY.md)).*

| Model / Calibrator Configuration | Split (`N=46,127`) | ROC-AUC | PR-AUC | Brier | Log Loss | ECE |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Served)* | **Validation** | **`0.7909`** | **`0.2853`** | `0.0654` | `0.2353` | **`0.0042`** |
| Tuned XGBoost *(Uncalibrated)* | **Test (Historical)** | `0.7898` | `0.2790` | `0.0660` | `0.2367` | `0.0039` |
| Tuned XGBoost + Phase 11 OOF Isotonic *(Re-scored)* | **Test (Historical)** | `0.7896` | `0.2734` | `0.0659` | `0.2367` | `0.0024` |
| Tuned XGBoost + Phase 8 Val-Fit Isotonic *(Legacy)* | **Test (Historical)** | `0.7883` | `0.2692` | `0.0661` | `0.2387` | `0.0045` |

**Dataset:** Kaggle Home Credit Default Risk — `307,511` labelled applicants (`24,825` defaults, **`8.07%`** default rate) split 70/15/15 (`215,257` train · `46,127` val · `46,127` test).  
**Feature Families (256 total = 240 numeric + 16 categorical):** `APP (147)` · `PREV (25)` · `CC (21)` · `BURO (20)` · `INST (16)` · `POS (14)` · `DERIVED (7)` · `BURO_BAL (6)`.

---

## Dashboard Pages (14 Routes)

| Route | What You Can Do |
| :--- | :--- |
| `/` | Executive overview: live KPIs, age/credit/income default profiles, global SHAP drivers, recent predictions |
| `/check-risk` | Interactive 6-input **illustrative heuristic** estimator (explicitly labeled, not XGBoost) |
| `/understand-results?id=100339` | **Genuine 256-feature XGBoost** score, risk band, and local **TreeSHAP** diverging bars |
| `/model-performance` | Interactive Plotly ROC, PR, and reliability curves with Validation vs. Test toggle |
| `/decision-analysis` | Threshold slider (`0.01–0.99`), confusion matrix, risk bands, assumed `5:1 / 10:1 / 20:1` cost ratios |
| `/data-pipeline` | Bronze → Silver → Gold row counts, cleaning audits, join integrity, and Spark `local[*]` config |
| `/research-insights` | Multi-tab research synthesis backed by live FastAPI artifact endpoints |
| `/experiments` | Searchable registry of `32` logged runs, E1 feature-family ablation, and E5 SHAP stability |
| `/fairness-audit` | Exploratory Gender & Age subgroup metrics with 95% bootstrap CIs and limitations |
| `/prediction-history` | Paginated audit trail separating genuine model calls, heuristics, and legacy demo rows |
| `/feature-dictionary` | Searchable definitions across all `256` active features |
| `/model-card` | Model card metadata, reconciled metrics, and SHA-256 evidence ledger |
| `/calibration` | Empirical calibration bins, ECE, Brier, log loss, and in-sample warnings |
| `/about` | Project overview, tech stack, dataset summary, and author info |

---

## API Overview

| Method & Endpoint | Purpose |
| :--- | :--- |
| `GET /api/health` · `/api/health/ready` | Liveness probe & readiness check (SHA-256 + 256-feature schema) |
| `GET /api/project/overview` | Dashboard KPIs, default-rate profiles, top global SHAP factors |
| `GET /api/applicants/{sk_id_curr}/score` | **Genuine** 256-feature calibrated XGBoost score + TreeSHAP |
| `POST /api/applicants/predict-risk` | 6-input **illustrative heuristic** estimate (strictly validated) |
| `GET /api/model/{curves,card,calibration-bins}` | Real ROC/PR/calibration arrays and SHA-256 evidence ledger |
| `GET /api/research/{metrics,decision-curves,experiments,subgroups}` | Precomputed evaluation, cost, registry, and subgroup artifacts |
| `GET /api/data/{pipeline-metrics,dictionary}` | Pipeline execution summaries and 256-feature dictionary |
| `GET /api/predictions/{recent,history,stats}` | Ephemeral local JSONL prediction log with provenance metadata |

Full interactive schema: **[creditlens-api-k3va.onrender.com/docs](https://creditlens-api-k3va.onrender.com/docs)**

---

## Quick Start

### Option 1 — Run Locally (FastAPI + Next.js)

```bash
# 1. Clone repo
git clone https://github.com/TSR0705/BIG_DATA_PROJECT.git
cd BIG_DATA_PROJECT

# 2. Backend (Python 3.11+)
python -m venv venv
venv\Scripts\activate            # macOS/Linux: source venv/bin/activate
pip install -r api/requirements-production.txt
uvicorn api.app.main:app --host 127.0.0.1 --port 8000

# 3. Frontend (in a second terminal, Node 20+)
cd frontend
npm ci
npm run build && npm start       # http://localhost:3000
```

### Option 2 — Run Backend with Docker (512 MB Cap)

```bash
docker build -t creditlens-api .
docker run --rm -p 8000:8080 --memory=512m \
  -e PORT=8080 \
  -e CORS_ORIGINS=http://localhost:3000 \
  creditlens-api
```

Check `http://localhost:8000/api/health/ready` → `{"status":"ready","total_features":256,"checksums_verified":true}`.

### Run Tests

```bash
# Backend API, artifact, and security suites (58 tests in ~5.5s)
pytest tests/test_api_endpoints.py tests/test_milestone2_artifact_apis.py tests/test_security_and_deployment.py -q

# Frontend checks
npm --prefix frontend run lint
frontend/node_modules/.bin/tsc -p frontend/tsconfig.json --noEmit
```

---

## Project Structure

```text
├── api/                 # Hardened FastAPI app (routes, schemas, services, security)
├── frontend/            # Next.js 16.5.3 App Router dashboard (14 routes, Plotly, Tailwind)
├── src/                 # Core PySpark ETL, feature engineering & inference engine
├── configs/             # Spark & pipeline YAML/schema configs
├── artifacts/           # Frozen XGBoost, OOF isotonic calibrator, preprocessor & SHAP matrix
├── data/                # Model-ready Parquet feature store & disjoint split indices
├── reports/             # Verified CSV/JSON evaluation, ablation, subgroup & audit outputs
├── tests/               # Pytest suites (API, artifact APIs, security, ETL & research phases)
├── scripts/             # Reproducible Phase 0–9 pipeline & calibration runners
├── docs/                # DEPLOYMENT.md, SECURITY.md, RESEARCH_INTEGRITY.md
├── Dockerfile           # Lean CPU-only Linux container (non-root UID 1000, 512 MB verified)
├── render.yaml          # Render Free tier blueprint
└── .env.example         # Placeholder environment configuration
```

---

## Documentation

- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Live Vercel + Render setup, 512 MB RAM benchmarks, Cloud Run fallback, rollback
- [`docs/SECURITY.md`](docs/SECURITY.md) — Dependency audits (`0` prod npm vulns), CORS, rate limiting, SHA-256 verification
- [`docs/RESEARCH_INTEGRITY.md`](docs/RESEARCH_INTEGRITY.md) — Split/calibrator separation, discrepancies (`D5/D6/D12/D13`, `E7`), limitations

---

## Honest Limitations

- **Research showcase, not a lending engine:** Built on a historical 2018 Kaggle dataset with no temporal dates; do not use for real underwriting or regulatory decisions.
- **No distributed cluster:** Offline ETL runs on PySpark `local[*]`, not a multi-node cluster.
- **Exploratory fairness only:** `CODE_GENDER` and `DAYS_BIRTH` are active model inputs; subgroup audits do not constitute fairness certification.
- **Assumed cost ratios:** `5:1`, `10:1`, and `20:1` FN:FP ratios are analytical scenarios, not actual lender losses.
- **Free-tier constraints:** Render Free sleeps after 15 min idle, and the JSONL prediction log is ephemeral.

---

## Author

**Tanmay Singh** · SRM Institute of Science and Technology  
[GitHub](https://github.com/TSR0705) · [Live App](https://creditlens-gilt-gamma.vercel.app/)
