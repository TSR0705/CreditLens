"""CreditLens FastAPI Backend Application."""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api.app.core.config import (
    ALLOWED_ORIGINS,
    API_AUTH_KEY,
    CORS_ALLOW_CREDENTIALS,
    DESCRIPTION,
    ENABLE_DOCS,
    ENVIRONMENT,
    PROJECT_NAME,
    VERSION,
)
from api.app.core.security import (
    RateLimitMiddleware,
    RequestSizeLimitMiddleware,
    SecurityHeadersMiddleware,
)
from api.app.routes import (
    applicants_router,
    data_router,
    health_router,
    model_router,
    predictions_router,
    project_router,
    research_router,
)
from api.app.services.model_service import get_inference_engine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("CreditLensAPI")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Preload frozen ML artifacts on startup (never initializes Spark)."""
    logger.info(
        "Starting CreditLens API (env=%s, docs=%s, api_key_auth=%s)...",
        ENVIRONMENT,
        ENABLE_DOCS,
        bool(API_AUTH_KEY),
    )
    try:
        engine = get_inference_engine()
        logger.info("Loaded ML Engine with %d features (checksums_verified=%s).", len(engine.feature_names), engine.checksums_verified)
    except Exception:
        logger.exception("Failed to preload model engine")
    yield
    logger.info("Shutting down CreditLens API...")


app = FastAPI(
    title=PROJECT_NAME,
    version=VERSION,
    description=DESCRIPTION,
    lifespan=lifespan,
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Prevent stack traces or internal host paths from leaking to API clients."""
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


# Middleware execution order (last added runs outermost):
# CORS -> SecurityHeaders -> RateLimit -> RequestSizeLimit -> Router
app.add_middleware(RequestSizeLimitMiddleware)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=CORS_ALLOW_CREDENTIALS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-API-Key"],
)

# Mount routers
app.include_router(health_router)
app.include_router(project_router)
app.include_router(model_router)
app.include_router(research_router)
app.include_router(data_router)
app.include_router(applicants_router)
app.include_router(predictions_router)


@app.get("/")
def root():
    return {
        "project": "CreditLens - Loan Default Prediction",
        "status": "online",
        "docs_url": "/docs",
        "api_health": "/api/health",
        "api_overview": "/api/project/overview",
        "api_recent_predictions": "/api/predictions/recent",
    }
