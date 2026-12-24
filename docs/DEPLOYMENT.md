# CreditLens — Deployment & Performance Guide

CreditLens runs live on a **`$0/month` split architecture** (no credit card required):

| Layer | Host | URL | Plan & Limits |
| :--- | :--- | :--- | :--- |
| **Frontend** | Vercel Hobby | https://creditlens-gilt-gamma.vercel.app | `$0/mo`, Next.js `16.5.3`, static prerendered (`frontend/`) |
| **Backend** | Render Free | https://creditlens-api-k3va.onrender.com | `$0/mo`, Docker (`python:3.11-slim`), `512 MB RAM`, `0.1 CPU`, 15-min auto-sleep |

---

## 1. How the Backend Fits in 512 MB RAM

Early container builds hit **`1.487 GiB` peak RAM** under 5× concurrent scoring (OOM-killing on 512 MB free tiers) and pulled a `336.6 MB` CUDA wheel. Two targeted optimizations solved both:

1. **CPU-only `xgboost-cpu==3.2.0`** in `api/requirements-production.txt` (removed `nvidia-nccl-cu12`).
2. **Single-threaded fragment/row-group Parquet scans** (`pa.set_cpu_count(1)`, `pa.set_io_thread_count(1)`, `use_threads=False`, `_SCAN_LOCK`, `release_unused()`) + bundling the `8.5 KB` precomputed `artifacts/dashboard_cache/*.json` files.

### Measured Linux Docker Benchmarks (`--memory=512m --memory-swap=512m`)

| Metric | Before | After (`free512`) |
| :--- | :---: | :---: |
| Startup RAM (256-feat model loaded) | `140.4 MiB` | **`141.4 MiB`** |
| After all 19 GET APIs + Overview | `648.7 MiB` *(OOM)* | **`169.4 MiB`** |
| 5× concurrent `score(100339)` peak RAM | `1.487 GiB` *(OOM)* | **`238.8 MiB`** (`−84%`) |
| Worst-case last-row IDs (`456255` + `456250`) | OOM | **`449.4 MiB`** (`OOMKilled=false`) |
| Warm inference + TreeSHAP latency | `236.1 ms` median | **`115.8 ms`** median (`94.8–169.2 ms`) |
| Pytest (API + M2 + Security, 58 tests) | `32.61 s` | **`5.55 s`** |

- **Image size:** `1.42 GB`, non-root `uid=1000(user)`.
- **Excluded from image (`.dockerignore`):** raw `dataset/` (`2.68 GB`), `data/{bronze,silver,gold,clustering}`, `random_forest.joblib` (`590 MB`), legacy models, `frontend/`, `.git/`, `.env`, dev `prediction_log.jsonl`.

---

## 2. Environment Variables

See `.env.example` for the full list (placeholders only — never commit secrets).

**Backend (Render):**
```env
ENVIRONMENT=production
PORT=10000
PROJECT_ROOT=/app
CORS_ORIGINS=https://creditlens-gilt-gamma.vercel.app
PREDICTION_LOG_EPHEMERAL=true
RATE_LIMIT_ENABLED=true
```
Optional: set `API_AUTH_KEY` to protect `/predict-risk` and `/{id}/score` with `X-API-Key`.

**Frontend (Vercel — Root Directory: `frontend`):**
```env
NEXT_PUBLIC_API_URL=https://creditlens-api-k3va.onrender.com
NEXT_PUBLIC_API_BASE_URL=https://creditlens-api-k3va.onrender.com
```

---

## 3. Alternative Host — Google Cloud Run (Scale-to-Zero)

For faster cold starts or higher traffic without 15-min Render spin-down, deploy the same `Dockerfile` to Cloud Run (`us-central1`, permanent free tier covers light demo traffic; billing account required):

```bash
gcloud run deploy creditlens-api \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi --cpu 1 --min-instances 0 --max-instances 2 --port 8080 \
  --set-env-vars "ENVIRONMENT=production,PROJECT_ROOT=/app,CORS_ORIGINS=https://<your-vercel-url>"
```

---

## 4. Rollback

- **Render:** Service → **Events / Deploys** → select previous healthy deploy → **Rollback**.
- **Vercel:** Project → **Deployments** → `⋯` on previous healthy build → **Promote to Production**.

---

## 5. Free-Tier Notes
- **Render Free cold start:** Spins down after 15 min of inactivity; first request after idle takes ~45–60 s.
- **Ephemeral prediction log:** Local JSONL resets on container restart/redeploy (disclosed transparently in `/api/predictions/stats` and `/prediction-history`).
