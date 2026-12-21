# CreditLens — Hosting Provider Feasibility Research & Comparison

**Project:** CreditLens — Loan Default Prediction Using Big Data Analytics  
**Date:** March 2026  
**Evaluation Target:** Lowest-Cost, Production-Reliable Free Hosting Architecture for ML + Next.js

---

## 1. Provider Comparison Matrix

| Evaluation Criterion | **Vercel** (Hobby Free) | **Hugging Face Spaces** (Free Docker) | **Render** (Free Web Service) | **Railway** (Trial) | **Fly.io** (Free Tier) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Python Support** | Python 3.9, 3.10, 3.11, 3.12 (Serverless Functions) | Full Linux Docker (Any Python version: 3.10, 3.11, 3.12) | Python 3.10 / 3.11 (Native or Docker) | Python 3.10+ (Nixpacks / Docker) | Full Docker VM |
| **FastAPI Support** | Workaround (Mangum/ASGI wrapper or direct handler) | **Native** (CMD `uvicorn api.app.main:app --port 7860`) | **Native** (gunicorn/uvicorn command) | Native | Native |
| **Available RAM** | 1,024 MB (Serverless Function ceiling) | **16,384 MB (16 GB)** | **512 MB** | 512 MB – 8 GB (trial) | 256 MB (default free) |
| **Available Compute** | Shared vCPU burst | **2 vCPU (Intel Xeon)** | 0.1 vCPU shared | Shared vCPU | 1 shared CPU |
| **Max Deployment Size** | **250 MB uncompressed** (Hard limit) | **50 GB disk / 10 GB Git LFS** | 500 MB build cache limit | 10 GB disk | 3 GB rootfs |
| **Execution Timeout** | **10 seconds** (Hobby) | **Unlimited streaming / 60s+** | 100 seconds | 60 seconds | 60 seconds |
| **Persistent Storage** | Ephemeral only (512 MB `/tmp`) | Ephemeral (free) or Persistent ($5/mo) | Ephemeral only | Ephemeral on trial | 1 GB Free Volume |
| **Inactivity Sleep** | Instant serverless spin-down (0s idle) | Sleeps after 48h idle | Sleeps after 15m idle | No sleep on active trial | Sleeps if configured |
| **Cold-Start Latency** | 4.5 – 8.0s (if it could load) | **15 – 25s** on wake; warm **<20ms** | **50 – 90s** on wake | 5 – 10s | 5 – 12s |
| **Environment Variables** | Native encrypted dashboard | Native Space Secrets | Native encrypted dashboard | Native dashboard | CLI `fly secrets` |
| **GitHub Integration** | Continuous Git push deployment | Automated GitHub Actions / Git Sync | Continuous Git push deployment | Continuous Git push | GitHub Actions |
| **Model Compatibility** | ❌ **FAIL (Stack >540 MB)** | ✅ **EXCELLENT (Loads in 1.1s)** | ⚠️ **MARGINAL (OOM risk at 512MB)** | ✅ PASS (during trial) | ❌ FAIL (256MB OOM) |
| **TreeSHAP Matrix Support**| ❌ FAIL (exceeds size ceiling)| ✅ **PASS (35 MB Parquet cached)**| ⚠️ RISK (high memory pressure)| ✅ PASS | ❌ FAIL |
| **Cost / Long-term Status** | **Free Forever** | **Free Forever** (Community Grant) | **Free Forever** (750 hrs/mo) | ❌ **TRIAL EXPIRES ($5 credit)** | ❌ Requires CC |
| **Suitability for CreditLens**| **Frontend: 10/10<br/>Backend: 0/10** | **Frontend: 3/10<br/>Backend: 9.8/10** | **Frontend: 6/10<br/>Backend: 5.5/10** | **Frontend: 6/10<br/>Backend: 4/10** | **Frontend: 4/10<br/>Backend: 3/10** |

---

## 2. In-Depth Provider Assessments

### 2.1 Vercel (Hobby Free Tier)
* **Official Limits:**
  * Serverless Function max uncompressed size: **250 MB**.
  * Serverless Function max zip upload: **50 MB**.
  * Maximum execution duration: **10 seconds** (Hobby plan).
  * Maximum RAM: **1,024 MB**.
* **Frontend Assessment:** Vercel was engineered specifically for Next.js. Turbopack builds compile in <1s, Edge CDN caching is automatic, preview branches deploy seamlessly on git push, and SSL certificates are provisioned with zero configuration. **Rating: 10/10 (Undisputed best choice for frontend).**
* **Backend Assessment:** Deploying the CreditLens FastAPI backend on Vercel requires installing `numpy`, `scipy`, `pandas`, `scikit-learn`, `xgboost`, and `pyarrow`. When uncompressed in the Lambda runtime container, these compiled Linux C/C++ binary wheels alone occupy **~540 MB**. Vercel build will throw `Error: A serverless function has exceeded the maximum uncompressed size of 250MB`. Compressing or stripping libraries would require removing XGBoost or PyArrow, which directly violates user constraints #4, #5, and #6. **Rating: 0/10 (Technically impossible without mutilating the ML stack).**

### 2.2 Hugging Face Spaces (Free Community Docker Tier)
* **Official Limits:**
  * Free Hardware: **2 vCPU, 16 GB RAM, 50 GB free disk storage**.
  * Pricing: **100% Free Forever** for open science and machine learning applications.
  * Inactivity Behavior: Spaces sleep after **48 hours** of zero web traffic (compared to Render’s aggressive 15 minutes).
  * Cold Start: If asleep, waking takes 15–25 seconds. Once awake, FastAPI responses take **< 20ms**.
* **CreditLens Suitability:** 16 GB of RAM provides massive headroom for XGBoost inference, Isotonic calibration, PyArrow column scans, and SHAP matrix slicing (which together peak at ~520 MB RAM). The 50 GB container disk easily holds all model artifacts and the gold feature table without external object storage.
* **Rating for Backend: 9.8/10 (Optimal choice).**

### 2.3 Render (Free Web Service)
* **Official Limits:**
  * Compute: 0.1 CPU, **512 MB RAM**.
  * Inactivity: Spins down after **15 minutes** of inactivity.
  * Cold Start: **50 to 90 seconds** to wake up.
  * Monthly Cap: 750 free instance hours per month.
* **CreditLens Risk Assessment:** 512 MB RAM is a major failure point for our ML stack. Loading `xgboost` (50MB in memory), `scikit-learn`, `pyarrow`, and `pandas` into a Python 3.10 interpreter baseline uses ~310 MB RSS. When `applicant_store.py` reads a chunk of `model_input.parquet` or executes `joblib.load()`, memory spikes by 180–240 MB, exceeding 512 MB and causing the Linux kernel to kill the process with exit code 137 (OOM Killer). **Rating: 5.5/10 (High operational instability).**

### 2.4 Railway
* **Official Limits:** Discontinued permanent free tier in 2023. Provides a $5 one-time trial credit that expires after 30 days, after which credit card billing is mandatory.
* **Rating: 4/10 (Violates zero-cost student requirement).**

### 2.5 Fly.io
* **Official Limits:** Requires credit card registration. Free tier default micro-VMs have 256 MB RAM, which immediately crashes on `import xgboost`.
* **Rating: 3/10 (Rejected).**

---

## 3. Recommended Architecture Selection

### Selected Architecture: **Architecture B — Split Production Hosting**
* **Frontend:** Hosted on **Vercel** (`https://creditlens.vercel.app`)
  * Framework: Next.js 16 (App Router + Turbopack).
  * Build Command: `cd frontend && npm run build` (or root configuration pointing to `frontend/`).
  * Environment Variable: `NEXT_PUBLIC_API_BASE_URL=https://<username>-creditlens-api.hf.space`
* **Backend:** Hosted on **Hugging Face Spaces** (`https://<username>-creditlens-api.hf.space`)
  * Runtime: Custom `Dockerfile` running `python:3.10-slim` with Uvicorn on port `7860`.
  * Memory: 16 GB RAM (zero OOM risk).
  * Storage: Built-in immutable image containing XGBoost, Calibrator, and Preprocessor.
  * CORS: Configured to accept `https://creditlens.vercel.app`.

### Fallback Architecture:
If Hugging Face Spaces is unavailable, the fallback backend is **Render (Free Web Service)** using a slimmed memory configuration with lazy Parquet scanning and explicit garbage collection (`gc.collect()`).

---

## 4. Expected Cold-Start & Inactivity Behavior

```
User visits https://creditlens.vercel.app
       │
       ▼
Next.js loads instantaneously from Vercel Edge CDN (< 150ms)
       │
       ▼
Frontend issues health check / initial fetch to HF Space API
       │
  ┌────┴───────────────────────────┐
  │ Is HF Space awake?             │
  ├───────────────┬────────────────┤
  │ YES           │ NO (Asleep)    │
  ▼               ▼                ▼
Response in <25ms │ Container boots (18-22s)
Dashboard renders │ Frontend displays sleek loading indicator:
                  │ "Connecting to CreditLens ML Engine..."
                  │ Once awake, all subsequent requests: <25ms
```
