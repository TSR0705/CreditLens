"""Applicant lookup and scoring routes (frozen engine, real applicant rows)."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status

from api.app.core.security import verify_optional_api_key
from api.app.schemas.applicants import PredictRiskRequest, PredictRiskResponse
from api.app.services.applicant_store import partition_of, search_ids
from api.app.services.prediction_service import (
    predict_applicant_risk,
    score_known_applicant,
)

router = APIRouter(prefix="/api/applicants", tags=["Applicants"])


@router.post("/predict-risk", response_model=PredictRiskResponse, dependencies=[Depends(verify_optional_api_key)])
def predict_risk(req: PredictRiskRequest) -> PredictRiskResponse:
    """Compute an illustrative 6-input heuristic estimate (NOT the 256-feature XGBoost model)."""
    result = predict_applicant_risk(
        age=req.age,
        annual_income=req.annual_income,
        employment_type=req.employment_type,
        loan_amount=req.loan_amount,
        loan_tenure_months=req.loan_tenure_months,
        existing_obligations=req.existing_obligations,
    )
    return PredictRiskResponse(**result)


@router.get("/example", response_model=PredictRiskRequest)
def get_example_applicant() -> PredictRiskRequest:
    """Return benchmark example applicant details shown in the design authority."""
    return PredictRiskRequest(
        age=32,
        annual_income=850000.0,
        employment_type="Salaried",
        loan_amount=1200000.0,
        loan_tenure_months=60,
        existing_obligations=18000.0,
    )


@router.get("/search")
def search_applicants(q: str = Query(..., min_length=1, max_length=12), limit: int = Query(8, ge=1, le=20)) -> Dict[str, Any]:
    """Prefix search over applicant IDs (SK_ID_CURR) in the labelled and inference tables."""
    hits = search_ids(q, limit=limit)
    return {"query": q, "count": len(hits), "results": hits}


@router.get("/sample")
def get_sample_applicants(limit: int = Query(5, ge=1, le=20)) -> List[Dict[str, Any]]:
    """Deprecated endpoint disabled to prevent seeding operational prediction history."""
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Endpoint deprecated and disabled: operational prediction history is not seeded with sample records.",
    )


@router.get("/{sk_id_curr}/score", dependencies=[Depends(verify_optional_api_key)])
def score_applicant(sk_id_curr: int = Path(..., gt=0, lt=10_000_000)) -> Dict[str, Any]:
    """Score one known applicant by ID. Returns 404 if the ID is not in the model-ready tables."""
    if partition_of(sk_id_curr) is None:
        raise HTTPException(status_code=404, detail=f"Applicant {sk_id_curr} not found")
    result = score_known_applicant(sk_id_curr, source="search")
    if result is None:
        raise HTTPException(status_code=404, detail=f"Applicant {sk_id_curr} not found")
    return result
