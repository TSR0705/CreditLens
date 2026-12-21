"""Prediction log routes (real engine outputs only)."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Query

from api.app.schemas.artifacts import PredictionHistoryResponse
from api.app.schemas.project import RecentPrediction
from api.app.services.artifact_service import get_prediction_history
from api.app.services.data_service import _recent_view
from api.app.services.prediction_log import count_predictions, read_predictions
from api.app.services.prediction_service import ensure_seeded_predictions

router = APIRouter(prefix="/api/predictions", tags=["Predictions"])


@router.get("/recent", response_model=List[RecentPrediction])
def get_recent_predictions(limit: int = Query(5, ge=1, le=50)) -> List[RecentPrediction]:
    """Most recent predictions produced through this API, newest first."""
    ensure_seeded_predictions()
    return [RecentPrediction(**_recent_view(e)) for e in read_predictions(limit=limit)]


@router.get("/history", response_model=PredictionHistoryResponse)
def prediction_history(
    limit: int = Query(25, ge=1, le=200),
    offset: int = Query(0, ge=0),
    inference_type: Optional[str] = Query(None, description="GENUINE_MODEL | ILLUSTRATIVE_ESTIMATE | SEEDED_SAMPLE"),
    risk_tier: Optional[str] = Query(None, max_length=32),
    q: Optional[str] = Query(None, max_length=32, description="Filter by applicant ID substring"),
) -> PredictionHistoryResponse:
    """Paginated, filterable prediction audit trail preserving duplicate IDs as distinct events."""
    return PredictionHistoryResponse(
        **get_prediction_history(
            limit=limit,
            offset=offset,
            inference_type=inference_type,
            risk_tier=risk_tier,
            q=q,
        )
    )


@router.get("/stats")
def get_prediction_stats() -> Dict[str, Any]:
    from api.app.core.config import PREDICTION_LOG_EPHEMERAL, PREDICTION_LOG_MAX_ENTRIES

    ensure_seeded_predictions()
    return {
        "logged_predictions": count_predictions(),
        "storage_mode": "ephemeral_local_jsonl" if PREDICTION_LOG_EPHEMERAL else "local_jsonl",
        "ephemeral": PREDICTION_LOG_EPHEMERAL,
        "max_entries": PREDICTION_LOG_MAX_ENTRIES,
        "note": "Local JSONL audit log only; records do not persist across container restarts or replacements.",
    }
