# CreditLens Production Inference Engine Container
# Multi-platform Linux container compatible with Google Cloud Run (PORT=8080),
# Render (PORT=10000), and Hugging Face Spaces Docker (PORT=7860, requires PRO plan).

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    PORT=8080 \
    PROJECT_ROOT=/app \
    ENVIRONMENT=production \
    PREDICTION_LOG_EPHEMERAL=true \
    PREDICTION_LOG_PATH=/app/artifacts/predictions/prediction_log.jsonl \
    DASHBOARD_CACHE_DIR=/app/artifacts/dashboard_cache

WORKDIR /app

# Install minimal OS runtime deps: curl (healthcheck) + libgomp1 (OpenMP for XGBoost)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Install pinned production Python dependencies (no PySpark, Jupyter, or training deps)
COPY api/requirements-production.txt /app/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Create non-root runtime user (UID 1000) and writable runtime directories
RUN useradd -m -u 1000 -s /usr/sbin/nologin user && \
    mkdir -p /app/artifacts/predictions /app/artifacts/dashboard_cache && \
    chown -R user:user /app/artifacts/predictions /app/artifacts/dashboard_cache

# Copy only required backend code, config, frozen artifacts, and precomputed reports
COPY --chown=user:user api /app/api
COPY --chown=user:user src /app/src
COPY --chown=user:user configs/spark.yaml /app/configs/spark.yaml
COPY --chown=user:user paper/final/repro/frozen_model_curves.json /app/paper/final/repro/frozen_model_curves.json
COPY --chown=user:user paper/final/repro/frozen_model_rescoring.json /app/paper/final/repro/frozen_model_rescoring.json
COPY --chown=user:user paper/final/repro/subgroup_flag_rates_validation.json /app/paper/final/repro/subgroup_flag_rates_validation.json
COPY --chown=user:user artifacts /app/artifacts
COPY --chown=user:user data /app/data
COPY --chown=user:user reports /app/reports

USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH

EXPOSE 8080

# Lightweight liveness probe (does not force heavy model load during initial startup)
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:${PORT:-8080}/api/health || exit 1

# Single worker avoids duplicating model + PyArrow memory footprint;
# exec ensures SIGTERM propagates cleanly for graceful shutdown.
CMD ["sh", "-c", "exec uvicorn api.app.main:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1 --proxy-headers --forwarded-allow-ips='*'"]
