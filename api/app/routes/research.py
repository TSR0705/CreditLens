"""Research metrics, decision curves, experiment registry, and subgroup audit routes."""

from typing import Optional
from fastapi import APIRouter, Query
from api.app.schemas.artifacts import (
    DecisionCurvesResponse,
    ExperimentsResponse,
    SubgroupsResponse,
)
from api.app.schemas.research import ResearchMetricsResponse
from api.app.services.artifact_service import (
    get_decision_curves,
    get_experiments,
    get_subgroups,
)
from api.app.services.data_service import get_research_metrics

router = APIRouter(prefix="/api/research", tags=["Research"])


@router.get("/metrics", response_model=ResearchMetricsResponse)
def get_metrics() -> ResearchMetricsResponse:
    """Return verified validation and holdout test benchmark metrics, plus subgroup evaluations."""
    return ResearchMetricsResponse(**get_research_metrics())


@router.get("/decision-curves", response_model=DecisionCurvesResponse)
def decision_curves(
    cost_ratio: Optional[str] = Query(None, description="Optional FN:FP ratio filter: 5:1 | 10:1 | 20:1"),
) -> DecisionCurvesResponse:
    """Return threshold/cost curves, optimal operating points, and risk-band summaries."""
    return DecisionCurvesResponse(**get_decision_curves(cost_ratio=cost_ratio))


@router.get("/experiments", response_model=ExperimentsResponse)
def experiments(
    experiment_name: Optional[str] = Query(None, max_length=64),
    model_name: Optional[str] = Query(None, max_length=64),
    status: Optional[str] = Query(None, max_length=32),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> ExperimentsResponse:
    """Return paginated experiment registry runs, E1 ablation results, and E5 SHAP stability metrics."""
    return ExperimentsResponse(
        **get_experiments(
            experiment_name=experiment_name,
            model_name=model_name,
            status=status,
            limit=limit,
            offset=offset,
        )
    )


@router.get("/subgroups", response_model=SubgroupsResponse)
def subgroups(
    dimension: Optional[str] = Query(None, max_length=32, description="Overall | Gender | Age Band"),
) -> SubgroupsResponse:
    """Return exploratory subgroup metrics with 95% bootstrap CIs and validation flag rates."""
    return SubgroupsResponse(**get_subgroups(dimension=dimension))
