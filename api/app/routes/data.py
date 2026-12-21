"""Data pipeline metrics and feature dictionary routes (read-only)."""

from typing import Optional

from fastapi import APIRouter, Query

from api.app.schemas.artifacts import FeatureDictionaryResponse, PipelineMetricsResponse
from api.app.services.artifact_service import get_feature_dictionary, get_pipeline_metrics

router = APIRouter(prefix="/api/data", tags=["Data"])


@router.get("/pipeline-metrics", response_model=PipelineMetricsResponse)
def pipeline_metrics() -> PipelineMetricsResponse:
    """Return verified Bronze/Silver/Gold execution summaries and local Spark configuration."""
    return PipelineMetricsResponse(**get_pipeline_metrics())


@router.get("/dictionary", response_model=FeatureDictionaryResponse)
def feature_dictionary(
    q: Optional[str] = Query(None, max_length=64, description="Search feature name or curated label"),
    feature_family: Optional[str] = Query(None, max_length=32),
    source_table: Optional[str] = Query(None, max_length=64),
    data_type: Optional[str] = Query(None, description="numeric | categorical"),
    limit: int = Query(50, ge=1, le=260),
    offset: int = Query(0, ge=0),
) -> FeatureDictionaryResponse:
    """Return searchable, paginated 256-feature dictionary from reconciliation & preprocessing artifacts."""
    return FeatureDictionaryResponse(
        **get_feature_dictionary(
            q=q,
            feature_family=feature_family,
            source_table=source_table,
            data_type=data_type,
            limit=limit,
            offset=offset,
        )
    )
