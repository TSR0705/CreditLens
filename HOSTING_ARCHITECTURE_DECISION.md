# CreditLens — Hosting Architecture Decision

**Date:** 2026-12-21  
**Measured Backend Container Requirements (`creditlens-api:release-candidate`):**
- Image size: **`1.42 GB`** (`xgboost-cpu==3.2.0`, Linux `amd64`)
- Startup → ready: **`~2.0 s`** (`594 ms` model load)
- Idle memory (after overview cache build): **`648.7 MiB`**
- Peak memory (5× concurrent 256-feat inference + TreeSHAP): **`1.487 GiB`**
- Recommended allocation: **`2 GiB RAM`**, **`1–2 vCPU`**, `PORT=8080`, `--workers 1`, scale-to-zero

---

## 1. Platform Comparison (Current Official Policies)

| Criterion | Vercel Hobby (Frontend) | Google Cloud Run (Backend) | Hugging Face Spaces Docker | Render Free Web Service | Render Standard (Paid) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Role** | Next.js `16.5.3` static/SSR UI | FastAPI Docker API | FastAPI Docker API | FastAPI Docker API | FastAPI Docker API |
| **RAM** | Serverless (static pages) | Configurable (`512 MiB–32 GiB`) → **use `2 GiB`** | 16 GB (CPU Basic) | **512 MB** *(OOM risk!)* | **2 GB** |
| **CPU** | Edge CDN + 4 CPU-hr/mo | Configurable (`1–2 vCPU`) | 2 vCPU | 0.1 vCPU | 1 vCPU |
| **Docker Support** | No (Node/Python serverless) | **Native custom Docker** | Native Docker (`PORT=7860`) | Native Docker (`PORT=10000`) | Native Docker |
| **Cold Start / Sleep** | Always-on static CDN | Scales to zero (~2–5 s cold start) | Sleeps after inactivity | Spins down after 15 min (~1 min wake) | Always-on |
| **Persistent Disk** | N/A | Ephemeral (stateless) | Ephemeral (resets on rebuild) | Ephemeral | Ephemeral (disk add-on paid) |
| **Free Eligibility / Cost** | **$0/mo** (personal / non-commercial student projects only) | **Permanent monthly free tier** (`180k vCPU-s`, `360k GiB-s`, `2M req/mo`); requires billing account attached; **$0/mo** under light demo traffic | **Requires paid HF PRO ($9/mo)** / Team / Enterprise plan for Docker CPU Basic *(HTTP 402 on free personal accounts)* | **$0/mo** (750 hrs/mo) — **INCOMPATIBLE** with measured `648.7 MiB`–`1.487 GiB` RAM | **Paid** (no free 2 GB tier) |
| **Verdict** | **SELECTED (Frontend)** | **SELECTED (Backend)** | **REJECTED for $0 goal** | **REJECTED (OOM on 512 MB)** | **Fallback only if GCP unavailable** |

---

## 2. Selected Architecture

```text
User Browser
   │
   ▼  HTTPS
Vercel Hobby ($0/mo, Next.js 16.5.3, 17 static prerendered pages)
   │  NEXT_PUBLIC_API_URL=https://<cloud-run-service-url>
   ▼  HTTPS + CORS (explicit origin allowlist)
Google Cloud Run (2 GiB RAM, 1–2 vCPU, min-instances=0, max-instances=2)
   │  creditlens-api:release-candidate (1.42 GB, non-root UID 1000, xgboost-cpu 3.2.0)
   ├── Frozen XGBoost + OOF Isotonic + Preprocessor (SHA-256 verified at startup)
   ├── Precomputed TreeSHAP & model-input Parquet (~206 MB read-only)
   └── Ephemeral local JSONL prediction log (bounded 5,000 entries)
```

### Why This Architecture Fits CreditLens
1. **Technically Sized to Measured Data:** Unlike 512 MB free tiers (which will crash under `648.7 MiB`–`1.487 GiB` peak usage), Cloud Run's `2 GiB` container keeps healthy headroom while scaling to zero when idle.
2. **Lowest Real Cost ($0/mo target):** Vercel Hobby ($0, non-commercial academic project) + Cloud Run permanent free tier (for low-to-moderate academic/demo traffic). For example, `100` active scoring sessions/month × `15 s` active time × `2 GiB` = `3,000 GiB-s` (**< 1%** of the `360,000 GiB-s/mo` free allowance).
3. **Zero Cold-Start Bloat:** `xgboost-cpu==3.2.0` + strict `.dockerignore` keeps image size at `1.42 GB` with `~2.0 s` app startup time.
4. **Honest Tradeoffs:**
   - Cloud Run requires attaching a Google Cloud billing account (set a **$1 budget alert**!).
   - Both Cloud Run and Vercel Hobby enforce ephemeral/stateless constraints — local JSONL prediction history resets on container recycle.
   - If the student does not have a Google Cloud billing account, the only viable paid fallback is Render Standard (2 GB RAM via [render.yaml](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/render.yaml)) or Hugging Face PRO ($9/mo Docker Space).
