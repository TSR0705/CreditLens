# CreditLens — Production Deployment & Rollback Guide

This guide covers deploying **CreditLens** using the validated split architecture:
- **Backend:** FastAPI + Docker (`creditlens-api:release-candidate`) on **Google Cloud Run** (`2 GiB RAM`, `PORT=8080`, scale-to-zero).
- **Frontend:** Next.js `16.5.3` on **Vercel Hobby** (`frontend/` root directory).

> **Authorization note:** These commands are prepared for **you** to execute using your own hosting accounts. Do not commit secrets, `.env` files, or API keys to Git.

---

## 1. Prerequisites

- Google Cloud account with billing enabled (configure a **$1–$5 monthly budget alert** to stay within Cloud Run's permanent free tier).
- Vercel Hobby account (personal/non-commercial academic use).
- `gcloud` CLI installed locally (for Cloud Run deploy).
- Repository pushed to GitHub (for Vercel auto-deploy).

---

## 2. Backend Deployment — Google Cloud Run

### Step 2.1 — Configure GCP Project & Artifact Registry
```bash
export PROJECT_ID="<your-gcp-project-id>"
export REGION="us-central1"          # Tier 1 region for Cloud Run free tier
export REPO="creditlens"
export SERVICE="creditlens-api"

gcloud config set project "$PROJECT_ID"
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com

gcloud artifacts repositories create "$REPO" \
  --repository-format=docker \
  --location="$REGION" \
  --description="CreditLens API images"
```

### Step 2.2 — Build & Push Image (from repository root)
```bash
export IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/${SERVICE}:v1.0.0"

# Option A: Build on Cloud Build (no local upload of base layers)
gcloud builds submit --tag "$IMAGE" .

# Option B: Build locally and push
docker build -t "$IMAGE" .
docker push "$IMAGE"
```

### Step 2.3 — Deploy to Cloud Run (2 GiB RAM, Scale-to-Zero)
```bash
gcloud run deploy "$SERVICE" \
  --image "$IMAGE" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2 \
  --concurrency 4 \
  --min-instances 0 \
  --max-instances 2 \
  --timeout 60 \
  --port 8080 \
  --set-env-vars "ENVIRONMENT=production,PROJECT_ROOT=/app,ENABLE_DOCS=true,RATE_LIMIT_ENABLED=true,RATE_LIMIT_INFERENCE_PER_MIN=30,RATE_LIMIT_GENERAL_PER_MIN=180,PREDICTION_LOG_EPHEMERAL=true,PREDICTION_LOG_MAX_ENTRIES=5000,CORS_ORIGINS=https://<your-vercel-app>.vercel.app"
```
*(Optional)* To restrict scoring endpoints (`/predict-risk`, `/{id}/score`) with an API key, store it in Secret Manager and add `--set-secrets="API_AUTH_KEY=creditlens-api-key:latest"`. Do **not** embed that key in Vercel frontend variables.

### Step 2.4 — Verify Backend Deployment
```bash
export BACKEND_URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
curl -fsS "${BACKEND_URL}/api/health"
curl -fsS "${BACKEND_URL}/api/health/ready"
curl -fsS "${BACKEND_URL}/api/applicants/100339/score" | head -c 300
```
Expected `/api/health/ready`: `{"status":"ready","models_loaded":true,"calibrator_loaded":true,"total_features":256,"categorical_features":16,"checksums_verified":true}`.

---

## 3. Frontend Deployment — Vercel Hobby

1. In Vercel Dashboard → **Add New Project** → import your GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Vercel detects [frontend/vercel.json](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/frontend/vercel.json) (`nextjs`, `npm ci`, `npm run build`).
4. Add **Environment Variables** (Production & Preview):
   - `NEXT_PUBLIC_API_URL` = `https://<your-cloud-run-service-url>` *(no trailing slash)*
   - `NEXT_PUBLIC_API_BASE_URL` = `https://<your-cloud-run-service-url>` *(optional alias)*
   - `NEXT_PUBLIC_USER_NAME` = `Guest User`
   - `NEXT_PUBLIC_USER_ROLE` = `Research Viewer`
5. Click **Deploy**.
6. After Vercel assigns your final production URL (e.g., `https://creditlens-xyz.vercel.app`), **update `CORS_ORIGINS` on Cloud Run** to match it exactly:
   ```bash
   gcloud run services update "$SERVICE" \
     --region "$REGION" \
     --update-env-vars "CORS_ORIGINS=https://creditlens-xyz.vercel.app"
   ```

---

## 4. Alternative Fallback — Render (Paid 2 GB Standard Plan)

If you cannot enable GCP billing, use the committed [render.yaml](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/render.yaml) blueprint (`plan: standard`, 2 GB RAM — **do not downgrade to Free 512 MB**, which will OOM-kill during concurrent inference). Set `CORS_ORIGINS` in the Render dashboard.

---

## 5. Rollback Procedures

### Cloud Run Rollback
```bash
# List previous revisions
gcloud run revisions list --service="$SERVICE" --region="$REGION"

# Route 100% traffic back to a prior healthy revision
gcloud run services update-traffic "$SERVICE" \
  --region "$REGION" \
  --to-revisions="<previous-revision-name>=100"
```

### Vercel Rollback
1. Open Vercel Dashboard → **Project → Deployments**.
2. Click the three-dot menu (`⋯`) on the previous known-good deployment → **Promote to Production**.

---

## 6. Post-Deployment Smoke Checklist

- [ ] `GET ${BACKEND_URL}/api/health/ready` returns `checksums_verified: true`, `256` features.
- [ ] `GET ${BACKEND_URL}/api/applicants/100339/score` returns `0.0154`, `LOW`, `GENUINE_TREESHAP`.
- [ ] `POST ${BACKEND_URL}/api/applicants/predict-risk` returns `ILLUSTRATIVE_HEURISTIC`.
- [ ] All 14 frontend routes load with zero CORS errors, zero console errors, zero HTTP ≥ 400.
- [ ] Prediction History displays ephemeral storage disclaimer honestly.
- [ ] GCP budget alert configured ($1–$5/month).
