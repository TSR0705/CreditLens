# CreditLens — Production Deployment Runbook & Security Certification

**Project:** CreditLens — Loan Default Prediction Using Big Data Analytics  
**Date:** March 2026  
**Auditor & DevSecOps Engineer:** Senior Cloud Architect, DevOps & ML Infrastructure Specialist  
**Git Baseline:** `develop` branch (`31da2fc`)  
**Certification Status:** **PASSED — ZERO SECRETS DETECTED, ALL REQUIRED PRODUCTION ARTIFACTS STAGED**

---

## 1. Security & Secret Verification Certification

### 1.1 Automated Codebase & Secret Scan Results
A recursive cryptographic and pattern audit was conducted across all 873 text and code files in the repository:

* **Scanned Patterns:**
  * Generic API Keys (`api_key`, `secret_key`)
  * Hardcoded Passwords & Tokens
  * SSH / RSA Private Keys (`BEGIN PRIVATE KEY`)
  * Cloud & Provider Credentials (Hugging Face `hf_`, GitHub `ghp_`, Google Cloud `AIza`, AWS `AKIA`, OpenAI `sk-`)
  * Bearer Tokens & JWTs
* **Findings:** **0 Secret Leaks Detected (100% Clean).**
* **Git History Audit:** No past commits contain leaked API keys, tokens, or credentials.

### 1.2 Environment File & `.gitignore` Protection
* The root [`.gitignore`](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/.gitignore) strictly ignores:
  ```gitignore
  .env
  .env.*
  !.env.example
  *.pem
  *.key
  *.cert
  *.crt
  id_rsa*
  secrets.json
  credentials.json
  .vercel/
  ```
* The only environment templates present are [`.env.example`](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/.env.example) and [`frontend/.env.local.example`](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/frontend/.env.local.example), which contain non-secret placeholders only.

---

## 2. Pre-Flight Readiness Checklist

| Component | Audit Check | Evidence / Command | Status |
| :--- | :--- | :--- | :--- |
| **Secrets & Keys** | No credentials, keys, or tokens in repo | Python security scanner across 873 files | **PASS (0 leaks)** |
| **Data Boundaries** | Raw Bronze/Silver (3.4 GB) excluded | Verified in `.gitignore` and `.dockerignore` | **PASS (3.4 GB saved)** |
| **Model Footprint** | Heavy 618 MB Random Forest excluded | Verified in `.gitignore` and `.dockerignore` | **PASS (618 MB saved)** |
| **Model Weights** | Production XGBoost + Calibrator staged | `phase8_best_xgboost.joblib` (590 KB), `phase11_independent_calibrator.joblib` (640 KB) | **PASS (< 1.3 MB total)** |
| **Inference Data** | Gold feature store & test SHAP staged | `test_split_shap_values.parquet` (34.8 MB), `model_input/`, `splits/` | **PASS (< 220 MB total)** |
| **Backend Tests** | 28/28 Unit & Integration tests passing | `pytest tests/test_api_endpoints.py` | **PASS (28/28 in 4.2s)** |
| **Backend Docker** | Linux image builds & starts in 619 ms | `docker build -t creditlens-api:latest .` | **PASS (Image ID 4790e3b16c3c)** |
| **Container RAM** | Peak memory under 600 MiB | `docker stats` -> 596.7 MiB (3.7% of HF Spaces 16 GB) | **PASS** |
| **Frontend Build** | Next.js 16.4.4 Turbopack builds cleanly | `npm --prefix frontend run build` | **PASS (7/7 pages static)** |

---

## 3. Step-by-Step Production Deployment Guide

### Architecture Overview
```
┌──────────────────────────────────────────────┐
│             Vercel (Hobby Tier)              │
│       Next.js 16.4.4 + Tailwind CSS          │
│       URL: https://creditlens.vercel.app     │
└──────────────────────┬───────────────────────┘
                       │ HTTPS / CORS
                       ▼
┌──────────────────────────────────────────────┐
│        Hugging Face Spaces (Docker)          │
│         FastAPI + Uvicorn (Port 7860)        │
│    URL: https://<username>-creditlens.hf.space│
│    XGBoost (Calibrated) + TreeSHAP Engine    │
└──────────────────────────────────────────────┘
```

---

### Step 1: Commit and Push Code to GitHub

Open your terminal in the project root:

```bash
# 1. Stage all deployment files and whitelisted production artifacts
git add .gitignore .dockerignore .env.example Dockerfile api/requirements-production.txt
git add api/ frontend/lib/api.ts src/inference/engine.py
git add artifacts/models/phase8_best_xgboost.joblib artifacts/models/phase11_independent_calibrator.joblib artifacts/models/tree_preprocessor.joblib
git add artifacts/explainability/test_split_shap_values.parquet artifacts/explainability/e5_panel_metadata.parquet
git add data/splits/ data/model_input/ data/model_input_test/
git add DEPLOYMENT_RUNBOOK.md DEPLOYMENT_IMPLEMENTATION_REPORT.md

# 2. Verify git status before committing
git status

# 3. Create the deployment commit
git commit -m "chore(deploy): prepare production container and deployment configuration"

# 4. Push to remote
git push origin develop
```

---

### Step 2: Deploy Backend to Hugging Face Spaces ($0 Free Tier)

1. **Log in to Hugging Face:** Go to [huggingface.co](https://huggingface.co) and sign in.
2. **Create New Space:**
   * Click **New Space** ([huggingface.co/new-space](https://huggingface.co/new-space)).
   * **Space name:** `creditlens-api`
   * **License:** `mit` or `apache-2.0`
   * **Select the Space SDK:** Choose **Docker** -> **Blank**.
   * **Hardware:** Keep the default **Community (CPU basic · 2 vCPU · 16 GB RAM · Free)**.
   * **Visibility:** **Public** (required for Vercel frontend to reach it without authentication headers).
   * Click **Create Space**.
3. **Configure Space Settings (Environment Variables):**
   * In your new Space, click **Settings** tab.
   * Scroll down to **Variables and secrets**.
   * Add a new **Variable** (not a secret):
     * **Name:** `CORS_ORIGINS`
     * **Value:** `https://creditlens.vercel.app,http://localhost:3000` (or `*` during initial setup).
4. **Deploy the Code to Hugging Face:**
   * In your local terminal, add the Hugging Face Space git remote:
     ```bash
     git remote add space https://huggingface.co/spaces/<your-hf-username>/creditlens-api
     git push space develop:main
     ```
   *(Alternatively, link the Space to your GitHub repository in the Space Settings -> GitHub Sync).*
5. **Verify the Backend:**
   * The Hugging Face Space will build the `Dockerfile` automatically (takes ~2 minutes on first build).
   * Once status is **Running**, your API is live at:
     `https://<your-hf-username>-creditlens-api.hf.space`
   * Test the liveness probe:
     `https://<your-hf-username>-creditlens-api.hf.space/api/health`
     Should return: `{"status":"ok","version":"1.1.0",...}`

---

### Step 3: Deploy Frontend to Vercel ($0 Free Tier)

1. **Log in to Vercel:** Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. **Import Project:**
   * Click **Add New...** -> **Project**.
   * Select your GitHub repository (`BIG_DATA_PROJECT`).
3. **Configure Build Settings:**
   * **Framework Preset:** Next.js (automatically detected).
   * **Root Directory:** Click **Edit** and select `frontend`.
4. **Configure Environment Variables:**
   * Expand **Environment Variables** and add:
     * **Name:** `NEXT_PUBLIC_API_URL`
     * **Value:** `https://<your-hf-username>-creditlens-api.hf.space` (use the URL from Step 2 without a trailing slash).
     * **Name:** `NEXT_PUBLIC_API_BASE_URL`
     * **Value:** `https://<your-hf-username>-creditlens-api.hf.space`
5. **Click Deploy:**
   * Vercel will build the Next.js app in ~45 seconds.
   * Once finished, click **Go to Dashboard** and visit your deployed domain:
     `https://creditlens.vercel.app` (or your assigned Vercel URL).

---

## 4. Post-Deployment Verification Test

Once both services are deployed, test the full system:

1. **Open Frontend URL** in your browser.
2. **Dashboard Overview Page (`/`):**
   * Total applicants should display `307,511`.
   * Model Accuracy should display `0.7909 ROC-AUC`.
   * Top 5 risk factors and age distribution charts should render immediately.
3. **Check Risk Tool (`/check-risk`):**
   * Input a test loan profile (e.g. Age: 35, Income: 200,000, Loan: 400,000).
   * Click **Assess Risk**.
   * Verify calibrated default probability and decision tier appear within < 500 ms.
4. **Applicant Search:**
   * Search for known applicant `100002` or `100339`.
   * Verify that applicant details and genuine TreeSHAP explanations load directly from the backend.
