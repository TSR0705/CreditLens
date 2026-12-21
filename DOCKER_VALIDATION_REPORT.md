# CreditLens — Docker Validation & Benchmark Report

**Date:** 2026-12-21  
**Image:** `creditlens-api:release-candidate` (`a41816ab708c`)  
**Engine:** Docker Desktop `29.8.2` (`linux/amd64`)  
**Base Image:** `python:3.11-slim`  

---

## 1. Root-Cause Fixes Applied to Container Build

1. **Missing Runtime Files Fixed in [Dockerfile](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/Dockerfile):**
   - Added `COPY configs/spark.yaml /app/configs/spark.yaml` (required by `GET /api/data/pipeline-metrics`).
   - Added explicit `COPY` of the 3 JSON files from `paper/final/repro/` (`frozen_model_curves.json`, `frozen_model_rescoring.json`, `subgroup_flag_rates_validation.json`) required by `/api/model/curves`, `/api/model/calibration-bins`, `/api/research/decision-curves`, and `/api/research/subgroups`.
2. **Eliminated GPU/CUDA Bloat in [api/requirements-production.txt](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/api/requirements-production.txt):**
   - Switched `xgboost==3.2.0` (which pulled a 336.6 MB `nvidia-nccl-cu12` CUDA wheel onto CPU-only Linux) to **`xgboost-cpu==3.2.0`**.
   - Removed unused `httpx` test-client dependency from runtime image.
   - Installed `libgomp1` (OpenMP runtime for XGBoost) + `curl` (healthcheck).
3. **Strict Context Hygiene in [.dockerignore](file:///c:/Users/ACER/Desktop/BIG_DATA_PROJECT/.dockerignore):**
   - Excluded raw datasets (`data/bronze/`, `data/silver/`, `data/gold/`, `data/clustering/`, `dataset/`).
   - Excluded non-deployed models (`random_forest.joblib` ~590 MB, `lightgbm.joblib`, `xgboost.joblib`, `logistic_regression.joblib`, `phase8_calibrated_model.joblib`, `phase11_oof_train_predictions.parquet`, `e5_panel_metadata.parquet`).
   - Excluded local dev logs/caches (`artifacts/predictions/`, `artifacts/dashboard_cache/`), report binaries/figures (`reports/figures/`, `reports/implementation/`, `reports/*.docx`), `frontend/`, `.git/`, `.env`, `tests/`, `scripts/`, `notebooks/`, `presentation/`, `report/`, `paper/` (except the 3 JSONs copied explicitly).
4. **Runtime Process Hardening:**
   - Non-root user: `uid=1000(user) gid=1000(user)`.
   - Writable `/app/artifacts/predictions` and `/app/artifacts/dashboard_cache` directories created cleanly during build.
   - `exec uvicorn api.app.main:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1 --proxy-headers --forwarded-allow-ips='*'`.

---

## 2. Image Inspection & Exclusion Verification

- **Final Image Size:** **`1.42 GB`** (`a41816ab708c`, built cleanly in `1m44s`).
- **Runtime User:** `uid=1000(user) gid=1000(user) groups=1000(user)`.
- **Verified Excluded (`EXISTS=False`):**
  - `/app/artifacts/models/random_forest.joblib`
  - `/app/artifacts/models/lightgbm.joblib`
  - `/app/artifacts/models/xgboost.joblib`
  - `/app/artifacts/predictions/prediction_log.jsonl`
  - `/app/data/bronze`, `/app/data/silver`, `/app/data/gold`
  - `/app/frontend`, `/app/.git`, `/app/.env`
- **Verified Included (`EXISTS=True`):**
  - `/app/configs/spark.yaml`
  - `/app/paper/final/repro/frozen_model_curves.json`
  - `/app/paper/final/repro/frozen_model_rescoring.json`
  - `/app/paper/final/repro/subgroup_flag_rates_validation.json`

---

## 3. Measured Startup, Resource Footprint & Latency

| Metric | Measured Value | Conditions |
| :--- | :--- | :--- |
| Time to `/api/health` 200 | **`2,026 ms`** | `docker run` → first HTTP 200 |
| ML engine preload (256 feats + SHA-256) | **`594 ms`** | Startup logs (`14:55:59,181` → `14:55:59,775`) |
| Memory after startup & model load | **`140.4 MiB`** | `docker stats --no-stream`, 88 PIDs |
| Memory after overview + all artifact APIs | **`648.7 MiB`** | Post PyArrow Parquet reads, 124 PIDs |
| Peak memory after sequential + 5× concurrent inference | **`1.487 GiB`** | 5× parallel `SK_ID_CURR=100339` scoring + TreeSHAP, 153 PIDs |
| Idle CPU % | **`0.10%–0.12%`** | Between requests |
| `/api/health` latency | **`5.5 ms`** | Lightweight liveness probe |
| `/api/project/overview?profile=age` | **`394.1 ms`** | First call (builds dashboard cache) |
| Cold inference + TreeSHAP (`100339`) | **`286.6 ms`** | `prob=0.015400`, `LOW`, `GENUINE_MODEL`, `GENUINE_TREESHAP` |
| Warm inference + TreeSHAP (10× seq.) | **`215.9–267.6 ms`** | Median **`236.1 ms`** |
- **5× concurrent inference burst:** **`1,202.2 ms` total** (`5/5 HTTP 200`, `918.5–1,177.7 ms` per req)

### Post-Optimization Verification (`creditlens-api:free512` — Hard `--memory=512m --memory-swap=512m`)
Switched `applicant_store.py` & `prediction_service.py` to single-threaded fragment/row-group Parquet scans (`pa.set_cpu_count(1)`, `pa.set_io_thread_count(1)`, `_SCAN_LOCK`, `use_threads=False`, `release_unused()`) and bundled the 4 tiny `artifacts/dashboard_cache/*.json` files (`8.5 KB`):

| Metric | Before (Multi-threaded) | After (`free512`) |
| :--- | :---: | :---: |
| Startup RAM | `140.4 MiB` | **`141.4 MiB` (27.6% of 512 MB)** |
| After all 19 GETs + Overview | `648.7 MiB` *(OOM on 512 MB)* | **`169.4 MiB` (33.1% of 512 MB)** |
| 10× seq. `score(100339)` latency | `236.1 ms` median | **`115.8 ms` median (`94.8–169.2 ms`)** |
| 5× concurrent `score(100339)` peak RAM | `1.487 GiB` *(OOM on 512 MB)* | **`238.8 MiB` (46.6% of 512 MB)** |
| 5× concurrent latency | `918.5–1,177.7 ms` | **`347.8–571.7 ms` (`5/5 200 OK`)** |
| Worst-case last-row IDs (`456255` + `456250`) | OOM | **`449.4 MiB` peak (`OOMKilled=false`)** |
| Pytest API + M2 + Security (58 tests) | `32.61 s` | **`5.55 s` (`58/58 PASS`)** |

> **Result:** Fits safely inside **Render Free (`512 MB RAM`, `$0/mo`, no credit card required)** with zero mock data and 100% genuine 256-feature XGBoost + OOF Isotonic + TreeSHAP.

---

## 4. Container Endpoint & Security Verification

- **18/18 GET endpoints** returned **`HTTP 200 OK`** inside the Linux container (`5.0 ms`–`394.1 ms`).
- **SHA-256 verification:** `/api/health/ready` returned `checksums_verified: true`, `total_features: 256`, `categorical_features: 16`.
- **Genuine inference match:** `SK_ID_CURR=100339` scored **`0.015400`** (`LOW`, `GENUINE_TREESHAP`, 5 factors), identical to Windows baseline.
- **Security checks inside container:**
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
  - CORS allowed `https://creditlens.vercel.app`; blocked `https://evil.example.com` (`400 Bad Request`, no ACAO header).
  - `/api/applicants/sample` → **`410 Gone`**.
  - `/api/applicants/9999999/score` → **`404 Not Found`**.
  - `/api/applicants/0/score` → **`422 Unprocessable Entity`**.
  - Oversized POST (70 KB) → **`413 Request Entity Too Large`**.
  - `POST /api/applicants/predict-risk` → **`200 OK` (`ILLUSTRATIVE_HEURISTIC`)**.
  - `/api/predictions/stats` → `storage_mode: "ephemeral_local_jsonl"`, `ephemeral: true`, `max_entries: 5000`.
