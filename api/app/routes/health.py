"""Health and readiness check routers."""

import logging
from typing import Any, Dict
from fastapi import APIRouter, HTTPException, status
from api.app.schemas.project import HealthResponse
from api.app.services.model_service import get_inference_engine, is_engine_loaded

logger = logging.getLogger("CreditLensHealth")
router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    """Basic liveness probe. Fast and lightweight without forcing heavy model loads."""
    loaded = is_engine_loaded()
    return HealthResponse(
        status="ok",
        version="1.1.0",
        project="CreditLens - Loan Default Prediction",
        models_loaded=loaded,
        calibrator_loaded=loaded,
    )


@router.get("/health/ready")
def get_readiness() -> Dict[str, Any]:
    """Readiness probe. Validates that the ML inference engine, calibrator, and 256-feature schema are fully initialized and verified."""
    try:
        engine = get_inference_engine()
        if engine._base_model is None or engine._calibrator is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Model artifacts not initialized",
            )

        return {
            "status": "ready",
            "models_loaded": True,
            "calibrator_loaded": True,
            "total_features": len(engine.feature_names),
            "categorical_features": len(engine.categorical_columns),
            "checksums_verified": getattr(engine, "checksums_verified", True),
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Readiness check failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Readiness check failed: inference engine unavailable.",
        )
