"""Core configuration settings for CreditLens API."""

import os
import pathlib
from typing import List

_env_root = os.environ.get("PROJECT_ROOT")
if _env_root:
    ROOT = pathlib.Path(_env_root).resolve()
else:
    ROOT = pathlib.Path(__file__).resolve().parents[3]

PROJECT_NAME: str = "CreditLens API"
VERSION: str = "1.1.0"
DESCRIPTION: str = "CreditLens - Loan Default Prediction API using Big Data Analytics & Explainable AI"

# Runtime Environment & Security Configuration
ENVIRONMENT: str = os.environ.get("ENVIRONMENT", "development").strip().lower()
ENABLE_DOCS: bool = os.environ.get("ENABLE_DOCS", "true").strip().lower() in ("1", "true", "yes")
API_AUTH_KEY: str = os.environ.get("API_AUTH_KEY", "").strip()
MAX_REQUEST_BODY_BYTES: int = int(os.environ.get("MAX_REQUEST_BODY_BYTES", "65536"))
RATE_LIMIT_ENABLED: bool = os.environ.get("RATE_LIMIT_ENABLED", "true").strip().lower() in ("1", "true", "yes")
RATE_LIMIT_INFERENCE_PER_MIN: int = int(os.environ.get("RATE_LIMIT_INFERENCE_PER_MIN", "30"))
RATE_LIMIT_GENERAL_PER_MIN: int = int(os.environ.get("RATE_LIMIT_GENERAL_PER_MIN", "180"))

# CORS Origins (configurable via CORS_ORIGINS env var)
_cors_env = os.environ.get("CORS_ORIGINS", "")
if _cors_env:
    ALLOWED_ORIGINS: List[str] = [o.strip() for o in _cors_env.split(",") if o.strip()]
else:
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]
CORS_ALLOW_CREDENTIALS: bool = "*" not in ALLOWED_ORIGINS

# File Paths
DATA_DIR = ROOT / "data"
ARTIFACTS_DIR = ROOT / "artifacts"
MODELS_DIR = ARTIFACTS_DIR / "models"
EXPLAINABILITY_DIR = ARTIFACTS_DIR / "explainability"
REPORTS_DIR = ROOT / "reports"
SPLITS_DIR = DATA_DIR / "splits"
MODEL_INPUT_PATH = DATA_DIR / "model_input" / "model_input.parquet"
MODEL_INPUT_TEST_PATH = DATA_DIR / "model_input_test" / "model_input_test.parquet"
MODEL_CARD_PATH = MODELS_DIR / "model_card.json" if (MODELS_DIR / "model_card.json").exists() else ROOT / "models" / "model_card.json"

# Verified research artifacts consumed by the dashboard
SPLIT_REPORT_PATH = REPORTS_DIR / "split_report.json"
SUBGROUP_ANALYSIS_PATH = REPORTS_DIR / "subgroup_analysis.csv"          # Phase 11 validation metrics (calibrated model)
SHAP_GLOBAL_IMPORTANCE_PATH = REPORTS_DIR / "shap_global_importance.csv"  # Phase 9 global SHAP (validation sample)
SHAP_TEST_VALUES_PATH = EXPLAINABILITY_DIR / "test_split_shap_values.parquet"  # Phase 11 SHAP matrix, frozen test split
SHAP_TEST_METADATA_PATH = EXPLAINABILITY_DIR / "test_split_shap_metadata.json"
PHASE11_CALIBRATION_METADATA_PATH = MODELS_DIR / "phase11_calibration_metadata.json"
FROZEN_MODEL_CURVES_PATH = ROOT / "paper" / "final" / "repro" / "frozen_model_curves.json"
FROZEN_MODEL_RESCORING_PATH = ROOT / "paper" / "final" / "repro" / "frozen_model_rescoring.json"
SUBGROUP_FLAG_RATES_PATH = ROOT / "paper" / "final" / "repro" / "subgroup_flag_rates_validation.json"
MODEL_COMPARISON_PATH = REPORTS_DIR / "model_comparison.csv"
DECISION_THRESHOLD_ANALYSIS_PATH = REPORTS_DIR / "decision_threshold_analysis.csv"
COST_ANALYSIS_PATH = REPORTS_DIR / "cost_analysis.csv"
EXPERIMENT_REGISTRY_PATH = REPORTS_DIR / "experiment_registry.csv"
ABLATION_RESULTS_PATH = REPORTS_DIR / "ablation_results.csv"
E5_SHAP_STABILITY_PATH = REPORTS_DIR / "e5_shap_stability.csv"
CALIBRATION_COMPARISON_PATH = REPORTS_DIR / "calibration_comparison.csv"
FEATURE_RECONCILIATION_PATH = REPORTS_DIR / "feature_family_reconciliation.csv"
BRONZE_INGESTION_SUMMARY_PATH = REPORTS_DIR / "bronze" / "ingestion_summary.json"
SILVER_CLEANING_SUMMARY_PATH = REPORTS_DIR / "silver" / "cleaning_summary.json"
GOLD_JOIN_AUDIT_PATH = REPORTS_DIR / "gold" / "join_audit.json"
SPARK_CONFIG_PATH = ROOT / "configs" / "spark.yaml"
PREPROCESSING_DIR = ARTIFACTS_DIR / "preprocessing"
NUMERIC_FEATURES_PATH = PREPROCESSING_DIR / "numeric_features.txt"
CATEGORICAL_FEATURES_PATH = PREPROCESSING_DIR / "categorical_features.txt"

# Cryptographic SHA256 hashes of frozen inference models for startup validation
MODEL_CHECKSUMS = {
    "base_model": "8ef900b09eef7b099f15218a953284967d03d5a33020198bd173c823cadb4ba0",
    "calibrator": "7a8ec3a8ccd164eef5507f8176b5c977440a03155e0f9478443a77d709e8f05a",
    "preprocessor": "deb7836edf45ca57e4346572951023196a731fbef4d707eefc0dfe98fac1fc3d",
}

# Runtime (non-versioned) data written by the API
PREDICTIONS_DIR = pathlib.Path(os.environ.get("PREDICTIONS_DIR", str(ARTIFACTS_DIR / "predictions")))
PREDICTION_LOG_PATH = pathlib.Path(os.environ.get("PREDICTION_LOG_PATH", str(PREDICTIONS_DIR / "prediction_log.jsonl")))
PREDICTION_LOG_MAX_ENTRIES: int = int(os.environ.get("PREDICTION_LOG_MAX_ENTRIES", "5000"))
PREDICTION_LOG_EPHEMERAL: bool = os.environ.get(
    "PREDICTION_LOG_EPHEMERAL",
    "true" if ENVIRONMENT == "production" else "false",
).strip().lower() in ("1", "true", "yes")
DASHBOARD_CACHE_DIR = pathlib.Path(os.environ.get("DASHBOARD_CACHE_DIR", str(ARTIFACTS_DIR / "dashboard_cache")))

# Frozen decision policy (Phase 8 cost-optimal 1:5 threshold, Phase 9/11 risk bands)
OPERATING_THRESHOLD: float = 0.16
RISK_BANDS = {"LOW": (0.0, 0.09), "MEDIUM": (0.09, 0.25), "HIGH": (0.25, 1.0)}
