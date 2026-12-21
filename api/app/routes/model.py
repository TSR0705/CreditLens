"""Model metadata, feature list, and real evaluation curve routes."""

import json
from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException, Query
from api.app.core.config import FROZEN_MODEL_CURVES_PATH, FROZEN_MODEL_RESCORING_PATH
from api.app.schemas.artifacts import CalibrationBinsResponse, ModelCardResponse
from api.app.schemas.model import ModelMetadataResponse
from api.app.services.model_service import get_model_metadata, get_inference_engine

router = APIRouter(prefix="/api/model", tags=["Model"])

MODEL_VARIANT_META: Dict[str, Dict[str, str]] = {
    "tuned_xgb_iso_oof": {
        "label": "Tuned XGBoost + Phase 11 OOF Isotonic (Served)",
        "artifact": "phase8_best_xgboost.joblib + phase11_independent_calibrator.joblib",
        "calibration_note": "5-fold Stratified OOF isotonic calibrator fitted strictly on training split (zero val/test leakage).",
    },
    "tuned_xgb_iso_val_fit": {
        "label": "Tuned XGBoost + Phase 8 Val-Fit Isotonic (Legacy)",
        "artifact": "phase8_calibrated_model.joblib",
        "calibration_note": "Isotonic calibrator fitted on validation split (in-sample on val; superseded by Phase 11 OOF).",
    },
    "tuned_xgb": {
        "label": "Tuned XGBoost (Uncalibrated)",
        "artifact": "phase8_best_xgboost.joblib",
        "calibration_note": "Uncalibrated raw probabilities from Phase 8 tuned XGBoost.",
    },
    "xgb_baseline": {
        "label": "XGBoost Baseline (Phase 7)",
        "artifact": "xgboost.joblib",
        "calibration_note": "Uncalibrated Phase 7 baseline XGBoost.",
    },
    "lgbm_baseline": {
        "label": "LightGBM Baseline (Phase 7)",
        "artifact": "lightgbm.joblib",
        "calibration_note": "Uncalibrated Phase 7 baseline LightGBM.",
    },
    "lr_baseline": {
        "label": "Logistic Regression Baseline (Phase 7)",
        "artifact": "logistic_regression.joblib + fitted_logistic_preprocessor.joblib",
        "calibration_note": "Uncalibrated Phase 7 baseline Logistic Regression.",
    },
}


@router.get("/metadata", response_model=ModelMetadataResponse)
def get_metadata() -> ModelMetadataResponse:
    """Return model parameters, architecture, calibration, and threshold specifications."""
    return ModelMetadataResponse(**get_model_metadata())


@router.get("/features")
def get_features() -> Dict[str, Any]:
    """Return list of all 256 required model features with type classification."""
    engine = get_inference_engine()
    cat_set = set(engine.categorical_columns)
    features = [
        {
            "name": name,
            "type": "categorical" if name in cat_set else "numeric",
        }
        for name in engine.feature_names
    ]
    return {
        "total_features": len(features),
        "categorical_count": len(cat_set),
        "numeric_count": len(features) - len(cat_set),
        "features": features,
    }


@router.get("/curves")
def get_model_curves(
    partition: str = Query("val", description="Evaluation partition: val | test"),
    model_key: str = Query(
        "tuned_xgb_iso_oof",
        description="Model variant key from frozen_model_curves.json",
    ),
) -> Dict[str, Any]:
    """Return real ROC, PR, and reliability curve arrays re-scored from frozen models (no synthetic curves)."""
    if partition not in {"val", "test"}:
        raise HTTPException(status_code=422, detail="partition must be 'val' or 'test'")
    if not FROZEN_MODEL_CURVES_PATH.exists():
        raise HTTPException(status_code=404, detail="Frozen model curve artifact not found")
    with open(FROZEN_MODEL_CURVES_PATH, "r", encoding="utf-8") as f:
        curves = json.load(f)
    part_data = curves.get(partition)
    if not part_data or model_key not in part_data:
        available = list(part_data.keys()) if isinstance(part_data, dict) else []
        raise HTTPException(
            status_code=404,
            detail=f"Model key '{model_key}' not found in '{partition}'. Available: {available}",
        )
    entry = part_data[model_key]
    meta = MODEL_VARIANT_META.get(model_key, {"label": model_key, "artifact": model_key, "calibration_note": ""})
    matched_metrics = None
    sample_size = None
    defaults = None
    if FROZEN_MODEL_RESCORING_PATH.exists():
        with open(FROZEN_MODEL_RESCORING_PATH, "r", encoding="utf-8") as f:
            rescore = json.load(f)
        pinfo = rescore.get("partitions", {}).get(partition, {})
        sample_size = pinfo.get("n")
        defaults = pinfo.get("defaults")
        minfo = pinfo.get("models", {}).get(model_key, {})
        overall = minfo.get("overall")
        if isinstance(overall, dict):
            matched_metrics = {
                "roc_auc": round(float(overall["roc_auc"]), 6),
                "pr_auc": round(float(overall["pr_auc"]), 6),
                "brier": round(float(overall["brier"]), 6),
                "log_loss": round(float(overall["log_loss"]), 6),
                "ece": round(float(overall["ece"]), 6),
            }
    return {
        "partition": partition,
        "model_key": model_key,
        "model_label": meta["label"],
        "artifact": meta["artifact"],
        "calibration_note": meta["calibration_note"],
        "sample_size": sample_size,
        "defaults": defaults,
        "metrics": matched_metrics,
        "available_models": [
            {"key": k, "label": MODEL_VARIANT_META.get(k, {}).get("label", k)}
            for k in part_data.keys()
        ],
        "source": "paper/final/repro/frozen_model_curves.json + frozen_model_rescoring.json",
        "fpr": entry.get("fpr", []),
        "tpr": entry.get("tpr", []),
        "recall": entry.get("recall", []),
        "precision": entry.get("precision", []),
        "reliability": entry.get("reliability", []),
    }


@router.get("/card", response_model=ModelCardResponse)
def model_card() -> ModelCardResponse:
    """Return sanitized model card JSON paired with a hash-anchored evidence ledger."""
    from api.app.services.artifact_service import get_model_card
    return ModelCardResponse(**get_model_card())


@router.get("/calibration-bins", response_model=CalibrationBinsResponse)
def calibration_bins(
    partition: str = Query("val", description="Evaluation partition: val | test"),
    model_key: str = Query("tuned_xgb_iso_oof", description="Model variant key from frozen_model_curves.json"),
) -> CalibrationBinsResponse:
    """Return empirical calibration reliability bins and historical calibration comparison rows."""
    from api.app.services.artifact_service import get_calibration_bins
    return CalibrationBinsResponse(**get_calibration_bins(partition=partition, model_key=model_key))
