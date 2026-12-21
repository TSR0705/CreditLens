"""Read-only service loading verified CreditLens research & pipeline artifacts.

Strict rules:
- Zero Spark initialization.
- Zero model retraining or mutation.
- Zero full Parquet scanning for metadata queries.
- Zero mock fallback data (missing/malformed artifacts raise explicit HTTP errors).
- Never leak local machine filesystem paths in API responses.
"""

from collections import Counter
import hashlib
import json
import math
import pathlib
import re
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
import pandas as pd

from api.app.core.config import (
    ABLATION_RESULTS_PATH,
    BRONZE_INGESTION_SUMMARY_PATH,
    CALIBRATION_COMPARISON_PATH,
    CATEGORICAL_FEATURES_PATH,
    COST_ANALYSIS_PATH,
    DECISION_THRESHOLD_ANALYSIS_PATH,
    E5_SHAP_STABILITY_PATH,
    EXPERIMENT_REGISTRY_PATH,
    FEATURE_RECONCILIATION_PATH,
    FROZEN_MODEL_CURVES_PATH,
    FROZEN_MODEL_RESCORING_PATH,
    GOLD_JOIN_AUDIT_PATH,
    MODEL_CARD_PATH,
    MODEL_COMPARISON_PATH,
    NUMERIC_FEATURES_PATH,
    OPERATING_THRESHOLD,
    PHASE11_CALIBRATION_METADATA_PATH,
    PREDICTION_LOG_PATH,
    ROOT,
    SILVER_CLEANING_SUMMARY_PATH,
    SPARK_CONFIG_PATH,
    SPLIT_REPORT_PATH,
    SUBGROUP_ANALYSIS_PATH,
    SUBGROUP_FLAG_RATES_PATH,
)
from api.app.core.feature_labels import FEATURE_LABELS
from api.app.services.data_service import _recent_view


# ------------------------------------------------------------------ safe loaders
def _rel(path: pathlib.Path) -> str:
    try:
        return path.resolve().relative_to(ROOT.resolve()).as_posix()
    except Exception:
        return path.name


def _require_file(path: pathlib.Path, label: str) -> pathlib.Path:
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail=f"Required artifact missing: {label} ({_rel(path)})")
    return path


def _load_json(path: pathlib.Path, label: str) -> Any:
    _require_file(path, label)
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError) as exc:
        raise HTTPException(status_code=500, detail=f"Malformed JSON artifact: {label} ({type(exc).__name__})")


def _load_csv(path: pathlib.Path, label: str) -> pd.DataFrame:
    _require_file(path, label)
    try:
        return pd.read_csv(path)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Malformed CSV artifact: {label} ({type(exc).__name__})")


def _opt_float(val: Any) -> Optional[float]:
    if val is None or pd.isna(val):
        return None
    f = float(val)
    return None if not math.isfinite(f) else f


def _opt_int(val: Any) -> Optional[int]:
    if val is None or pd.isna(val):
        return None
    return int(val)


def _opt_str(val: Any) -> Optional[str]:
    if val is None or pd.isna(val):
        return None
    s = str(val).strip()
    return None if s in ("", "NA", "nan", "None") else s


def _sha256_prefix(path: pathlib.Path) -> Optional[str]:
    if not path.exists() or not path.is_file():
        return None
    # Guard against hashing giant binary artifacts on request
    if path.stat().st_size > 20 * 1024 * 1024:
        return None
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def _sanitize_paths(obj: Any) -> Any:
    """Redact Windows/POSIX absolute local user paths from nested JSON objects."""
    win_pat = re.compile(r"[A-Za-z]:[\\/][^\"'\s]*")
    if isinstance(obj, dict):
        return {k: _sanitize_paths(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize_paths(v) for v in obj]
    if isinstance(obj, str):
        if win_pat.search(obj):
            return "[local path redacted]"
        return obj
    return obj


# ------------------------------------------------------------------ 1. Decision curves
def get_decision_curves(cost_ratio: Optional[str] = None) -> Dict[str, Any]:
    df_thresh = _load_csv(DECISION_THRESHOLD_ANALYSIS_PATH, "decision threshold analysis")
    df_cost = _load_csv(COST_ANALYSIS_PATH, "cost analysis")
    available_ratios = [str(r) for r in df_thresh["cost_ratio"].dropna().unique().tolist()]

    if cost_ratio is not None and cost_ratio not in available_ratios:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid cost_ratio '{cost_ratio}'. Allowed values: {available_ratios}",
        )

    optimal_by_ratio: Dict[str, Dict[str, Any]] = {}
    for ratio in available_ratios:
        sub = df_thresh[df_thresh["cost_ratio"] == ratio]
        best = sub.loc[sub["cost_per_applicant"].idxmin()]
        optimal_by_ratio[ratio] = _to_threshold_row(best)

    filtered = df_thresh[df_thresh["cost_ratio"] == cost_ratio] if cost_ratio else df_thresh
    threshold_rows = [_to_threshold_row(r) for _, r in filtered.iterrows()]
    cost_matrix_rows = [
        {
            "threshold": float(r["threshold"]),
            "tn": int(r["tn"]),
            "fp": int(r["fp"]),
            "fn": int(r["fn"]),
            "tp": int(r["tp"]),
            "cost_1_1": float(r["cost_1_1"]),
            "total_cost_1_1": float(r["total_cost_1_1"]),
            "cost_1_2": float(r["cost_1_2"]),
            "total_cost_1_2": float(r["total_cost_1_2"]),
            "cost_1_5": float(r["cost_1_5"]),
            "total_cost_1_5": float(r["total_cost_1_5"]),
            "cost_1_10": float(r["cost_1_10"]),
            "total_cost_1_10": float(r["total_cost_1_10"]),
        }
        for _, r in df_cost.iterrows()
    ]

    rb_val: List[Dict[str, Any]] = []
    rb_test: List[Dict[str, Any]] = []
    if FROZEN_MODEL_RESCORING_PATH.exists():
        rescore = _load_json(FROZEN_MODEL_RESCORING_PATH, "frozen model rescoring")
        rb = rescore.get("risk_bands", {})
        rb_val = rb.get("val", {}).get("tuned_xgb_iso_oof", [])
        rb_test = rb.get("test", {}).get("tuned_xgb_iso_oof", [])

    return {
        "positive_class": "TARGET=1 (Loan Default)",
        "threshold_convention": "Applicants with predicted probability p >= threshold are flagged / rejected.",
        "cost_assumption_disclosure": (
            "Cost ratios (5:1, 10:1, 20:1) are assumed FN:FP relative penalty scenarios for decision-theoretic analysis, "
            "not estimated real-world lender loss-given-default figures."
        ),
        "evaluation_partition": "Validation split (N=46,127) for threshold/cost curves; risk bands show served Phase 11 OOF calibrator on validation and test (historical access).",
        "available_cost_ratios": available_ratios,
        "selected_cost_ratio": cost_ratio,
        "optimal_by_ratio": optimal_by_ratio,
        "threshold_rows": threshold_rows,
        "cost_matrix_rows": cost_matrix_rows,
        "risk_bands_validation": rb_val,
        "risk_bands_test": rb_test,
        "sources": [
            _rel(DECISION_THRESHOLD_ANALYSIS_PATH),
            _rel(COST_ANALYSIS_PATH),
            _rel(FROZEN_MODEL_RESCORING_PATH),
        ],
    }


def _to_threshold_row(r: Any) -> Dict[str, Any]:
    return {
        "threshold": float(r["threshold"]),
        "c_fn": float(r["c_fn"]),
        "c_fp": float(r["c_fp"]),
        "cost_ratio": str(r["cost_ratio"]),
        "total_cost": float(r["total_cost"]),
        "cost_per_applicant": float(r["cost_per_applicant"]),
        "tp": int(r["tp"]),
        "fp": int(r["fp"]),
        "tn": int(r["tn"]),
        "fn": int(r["fn"]),
        "approval_rate": float(r["approval_rate"]),
        "rejection_rate": float(r["rejection_rate"]),
        "precision": float(r["precision"]),
        "recall": float(r["recall"]),
        "f1": float(r["f1"]),
        "f2": float(r["f2"]),
        "specificity": float(r["specificity"]),
        "balanced_accuracy": float(r["balanced_accuracy"]),
    }


# ------------------------------------------------------------------ 2. Experiments
def get_experiments(
    experiment_name: Optional[str] = None,
    model_name: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    df = _load_csv(EXPERIMENT_REGISTRY_PATH, "experiment registry")
    df_abl = _load_csv(ABLATION_RESULTS_PATH, "ablation results")
    df_stab = _load_csv(E5_SHAP_STABILITY_PATH, "E5 SHAP stability")

    status_counts = {str(k): int(v) for k, v in df["experiment_status"].value_counts().to_dict().items()}
    avail_names = sorted(str(x) for x in df["experiment_name"].dropna().unique().tolist())
    avail_models = sorted(str(x) for x in df["model_name"].dropna().unique().tolist())

    filtered = df
    if experiment_name:
        filtered = filtered[filtered["experiment_name"].astype(str).str.contains(experiment_name, case=False, na=False)]
    if model_name:
        filtered = filtered[filtered["model_name"].astype(str).str.contains(model_name, case=False, na=False)]
    if status:
        filtered = filtered[filtered["experiment_status"].astype(str).str.upper() == status.strip().upper()]

    metric_cols = [c for c in df.columns if c.startswith("metric_")]
    sliced = filtered.iloc[offset : offset + limit]
    experiments = [
        {
            "experiment_id": str(r["experiment_id"]),
            "experiment_name": str(r["experiment_name"]),
            "model_name": str(r["model_name"]),
            "feature_set": str(r["feature_set"]),
            "imbalance_strategy": _opt_str(r.get("imbalance_strategy")),
            "calibration_strategy": _opt_str(r.get("calibration_strategy")),
            "random_seed": _opt_int(r.get("random_seed")),
            "feature_count": _opt_int(r.get("feature_count")),
            "runtime_seconds": _opt_float(r.get("runtime_seconds")),
            "git_commit": _opt_str(r.get("git_commit")),
            "execution_timestamp": _opt_str(r.get("execution_timestamp")),
            "experiment_status": str(r["experiment_status"]),
            "metrics": {c.replace("metric_", ""): _opt_float(r.get(c)) for c in metric_cols},
        }
        for _, r in sliced.iterrows()
    ]

    ablation_rows = [
        {
            "config_key": str(r["config_key"]),
            "config_name": str(r["config_name"]),
            "experiment_type": str(r["experiment_type"]),
            "feature_count": int(r["feature_count"]),
            "feature_groups": str(r["feature_groups"]),
            "roc_auc": float(r["roc_auc"]),
            "pr_auc": float(r["pr_auc"]),
            "log_loss": float(r["log_loss"]),
            "brier_score": float(r["brier_score"]),
            "delta_roc_auc_vs_full": float(r["delta_roc_auc_vs_full"]),
            "delta_pr_auc_vs_full": float(r["delta_pr_auc_vs_full"]),
            "delta_roc_auc_vs_app": float(r["delta_roc_auc_vs_app"]),
            "delta_pr_auc_vs_app": float(r["delta_pr_auc_vs_app"]),
            "roc_auc_ci_lower": _opt_float(r.get("roc_auc_ci_lower")),
            "roc_auc_ci_upper": _opt_float(r.get("roc_auc_ci_upper")),
            "fit_time_seconds": _opt_float(r.get("fit_time_seconds")),
        }
        for _, r in df_abl.iterrows()
    ]

    stability_rows = [
        {
            "strategy": str(r["strategy"]),
            "retrains": int(r["retrains"]),
            "panel_size": int(r["panel_size"]),
            "mean_kendall_tau": float(r["mean_kendall_tau"]),
            "top10_overlap": float(r["top10_overlap"]),
            "jaccard_k3_mean": float(r["jaccard_k3_mean"]),
            "jaccard_k4_mean": float(r["jaccard_k4_mean"]),
            "jaccard_k5_mean": float(r["jaccard_k5_mean"]),
            "risk_band_change_pct": float(r["risk_band_change_pct"]),
            "low_band_retention": float(r["low_band_retention"]),
            "med_band_retention": float(r["med_band_retention"]),
            "high_band_retention": float(r["high_band_retention"]),
        }
        for _, r in df_stab.iterrows()
    ]

    return {
        "total_experiments": int(len(df)),
        "filtered_count": int(len(filtered)),
        "limit": limit,
        "offset": offset,
        "status_counts": status_counts,
        "available_experiment_names": avail_names,
        "available_models": avail_models,
        "experiments": experiments,
        "ablation_results": ablation_rows,
        "shap_stability": stability_rows,
        "sources": [
            _rel(EXPERIMENT_REGISTRY_PATH),
            _rel(ABLATION_RESULTS_PATH),
            _rel(E5_SHAP_STABILITY_PATH),
        ],
    }


# ------------------------------------------------------------------ 3. Subgroups
_FLAG_KEY_MAP = {
    "Full Population": "All",
    "Female (F)": "Female",
    "Male (M)": "Male",
    "Under 25": "Age <25",
    "25-40": "Age 25-40",
    "40-55": "Age 40-55",
    "55 and above": "Age 55+",
}


def get_subgroups(dimension: Optional[str] = None) -> Dict[str, Any]:
    df = _load_csv(SUBGROUP_ANALYSIS_PATH, "subgroup analysis")
    avail_dims = [str(x) for x in df["subgroup_dimension"].dropna().unique().tolist()]

    flag_data: Dict[str, Any] = {}
    sources = [_rel(SUBGROUP_ANALYSIS_PATH)]
    if SUBGROUP_FLAG_RATES_PATH.exists():
        flag_data = _load_json(SUBGROUP_FLAG_RATES_PATH, "subgroup flag rates")
        sources.append(_rel(SUBGROUP_FLAG_RATES_PATH))

    filtered = df
    if dimension:
        filtered = df[df["subgroup_dimension"].astype(str).str.lower() == dimension.strip().lower()]

    rows = []
    for _, r in filtered.iterrows():
        name = str(r["subgroup_name"])
        extra = flag_data.get(_FLAG_KEY_MAP.get(name, name), {})
        rows.append(
            {
                "dimension": str(r["subgroup_dimension"]),
                "subgroup_name": name,
                "sample_size": int(r["sample_size"]),
                "population_share": float(r["population_share"]),
                "defaults": int(r["defaults"]),
                "default_rate": float(r["default_rate"]),
                "roc_auc": _opt_float(r.get("roc_auc")),
                "roc_auc_ci": _opt_str(r.get("roc_auc_ci")),
                "pr_auc": _opt_float(r.get("pr_auc")),
                "pr_auc_ci": _opt_str(r.get("pr_auc_ci")),
                "brier_score": float(r["brier_score"]),
                "brier_score_ci": _opt_str(r.get("brier_score_ci")),
                "ece": float(r["ece"]),
                "ece_ci": _opt_str(r.get("ece_ci")),
                "precision_at_016": _opt_float(r.get("precision_at_016")),
                "precision_ci": _opt_str(r.get("precision_ci")),
                "recall_at_016": _opt_float(r.get("recall_at_016")),
                "recall_ci": _opt_str(r.get("recall_ci")),
                "flag_rate_at_016": _opt_float(extra.get("flag_rate")),
                "fpr_at_016": _opt_float(extra.get("fpr")),
                "audit_note": str(r.get("audit_note", "")),
            }
        )

    return {
        "evaluation_partition": "Validation split (N=46,127, served Phase 11 OOF calibrator)",
        "operating_threshold": OPERATING_THRESHOLD,
        "fairness_disclaimer": (
            "Exploratory descriptive subgroup audit only. Does NOT constitute legal fairness certification, "
            "disparate-impact clearance, or causal evidence. CODE_GENDER and DAYS_BIRTH are active model inputs."
        ),
        "available_dimensions": avail_dims,
        "subgroups": rows,
        "sources": sources,
    }


# ------------------------------------------------------------------ 4. Pipeline metrics
def _parse_spark_yaml() -> Dict[str, Any]:
    _require_file(SPARK_CONFIG_PATH, "spark config")
    cfg: Dict[str, str] = {}
    with open(SPARK_CONFIG_PATH, "r", encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if not s or s.startswith("#") or ":" not in s:
                continue
            k, v = s.split(":", 1)
            key = k.strip()
            # Never expose local machine runtime paths
            if key in {"java_home", "hadoop_home"}:
                continue
            cfg[key] = v.strip().strip("'\"")
    master = cfg.get("master", "local[*]")
    is_local = master.startswith("local")
    return {
        "app_name": cfg.get("app_name", "loan-default-bigdata"),
        "master": master,
        "driver_memory": cfg.get("driver_memory", "unknown"),
        "shuffle_partitions": int(cfg["shuffle_partitions"]) if cfg.get("shuffle_partitions", "").isdigit() else None,
        "adaptive_enabled": cfg.get("adaptive_enabled", "").lower() == "true" if "adaptive_enabled" in cfg else None,
        "execution_note": (
            "Single-machine local Spark execution (NOT a distributed multi-node cluster)."
            if is_local
            else f"Configured Spark master: {master}"
        ),
    }


def get_pipeline_metrics() -> Dict[str, Any]:
    bronze = _load_json(BRONZE_INGESTION_SUMMARY_PATH, "bronze ingestion summary")
    silver = _load_json(SILVER_CLEANING_SUMMARY_PATH, "silver cleaning summary")
    gold_joins = _load_json(GOLD_JOIN_AUDIT_PATH, "gold join audit")
    spark_info = _parse_spark_yaml()

    bronze_tables = [
        {
            "table": str(t["table"]),
            "source_rows": int(t["source_rows"]),
            "bronze_rows": int(t["bronze_rows"]),
            "row_count_match": bool(t["row_count_match"]),
            "source_columns": int(t["source_columns"]),
            "bronze_columns": int(t["bronze_columns"]),
            "schema_match": bool(t["schema_match"]),
            "bronze_size_mb": float(t["output_size_mb"]),
            "duration_seconds": float(t["total_duration_seconds"]),
            "status": str(t["status"]),
        }
        for t in bronze.get("tables", {}).values()
    ]

    joins = [
        {
            "join": str(j["join"]),
            "spine": str(j["spine"]),
            "feature_table": str(j["feature_table"]),
            "join_key": str(j["join_key"]),
            "left_rows": int(j["left_rows"]),
            "right_rows": int(j["right_rows"]),
            "output_rows": int(j["output_rows"]),
            "row_increase": int(j["row_increase"]),
            "duration_seconds": float(j["duration_seconds"]),
            "status": str(j["status"]),
        }
        for j in gold_joins
    ]

    return {
        "bronze_tables_count": int(bronze["total_tables"]),
        "bronze_all_passed": bool(bronze["all_passed"]),
        "bronze_total_rows": int(bronze["total_rows"]),
        "bronze_total_size_mb": float(bronze["total_size_mb"]),
        "bronze_runtime_seconds": float(bronze["total_runtime_seconds"]),
        "bronze_timestamp": bronze.get("timestamp"),
        "bronze_tables": bronze_tables,
        "silver_tables_cleaned": int(silver["tables_cleaned"]),
        "silver_all_passed": bool(silver["all_passed"]),
        "silver_total_rows": int(silver["total_rows"]),
        "silver_total_size_mb": float(silver["total_size_mb"]),
        "silver_runtime_seconds": float(silver["total_runtime_seconds"]),
        "silver_transformations_count": int(silver["transformations_count"]),
        "gold_joins": joins,
        "gold_zero_row_explosion": all(j["row_increase"] == 0 for j in joins),
        "spark_execution": spark_info,
        "sources": [
            _rel(BRONZE_INGESTION_SUMMARY_PATH),
            _rel(SILVER_CLEANING_SUMMARY_PATH),
            _rel(GOLD_JOIN_AUDIT_PATH),
            _rel(SPARK_CONFIG_PATH),
        ],
    }


# ------------------------------------------------------------------ 5. Feature dictionary
def get_feature_dictionary(
    q: Optional[str] = None,
    feature_family: Optional[str] = None,
    source_table: Optional[str] = None,
    data_type: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    df = _load_csv(FEATURE_RECONCILIATION_PATH, "feature family reconciliation")
    cat_set = set()
    num_set = set()
    if CATEGORICAL_FEATURES_PATH.exists():
        cat_set = {ln.strip() for ln in open(CATEGORICAL_FEATURES_PATH, encoding="utf-8") if ln.strip()}
    if NUMERIC_FEATURES_PATH.exists():
        num_set = {ln.strip() for ln in open(NUMERIC_FEATURES_PATH, encoding="utf-8") if ln.strip()}

    if data_type is not None and data_type not in {"numeric", "categorical"}:
        raise HTTPException(status_code=422, detail="data_type must be 'numeric' or 'categorical'")

    rows: List[Dict[str, Any]] = []
    family_counts: Counter = Counter()
    source_counts: Counter = Counter()
    type_counts: Counter = Counter()

    for _, r in df.iterrows():
        fname = str(r["feature_name"])
        dtype = "categorical" if fname in cat_set else "numeric" if fname in num_set else "unknown"
        fam = str(r["feature_family"])
        src = str(r["source_table"])
        curated = FEATURE_LABELS.get(fname)
        family_counts[fam] += 1
        source_counts[src] += 1
        type_counts[dtype] += 1
        rows.append(
            {
                "feature_name": fname,
                "data_type": dtype,
                "feature_family": fam,
                "source_table": src,
                "derived_status": str(r["derived_status"]),
                "ablation_group": str(r["ablation_group"]),
                "inclusion_exclusion_reason": str(r["inclusion_exclusion_reason"]),
                "description": curated,
                "description_status": "curated" if curated else "requires_documentation",
                "used_by_frozen_model": fname in cat_set or fname in num_set,
            }
        )

    filtered = rows
    if q:
        ql = q.strip().lower()
        filtered = [
            f for f in filtered
            if ql in f["feature_name"].lower() or (f["description"] and ql in f["description"].lower())
        ]
    if feature_family:
        filtered = [f for f in filtered if f["feature_family"].lower() == feature_family.strip().lower()]
    if source_table:
        filtered = [f for f in filtered if f["source_table"].lower() == source_table.strip().lower()]
    if data_type:
        filtered = [f for f in filtered if f["data_type"] == data_type]

    return {
        "total_features": len(rows),
        "filtered_count": len(filtered),
        "limit": limit,
        "offset": offset,
        "family_counts": dict(family_counts.most_common()),
        "source_table_counts": dict(source_counts.most_common()),
        "data_type_counts": dict(type_counts),
        "features": filtered[offset : offset + limit],
        "sources": [
            _rel(FEATURE_RECONCILIATION_PATH),
            _rel(NUMERIC_FEATURES_PATH),
            _rel(CATEGORICAL_FEATURES_PATH),
            "api/app/core/feature_labels.py",
        ],
    }


# ------------------------------------------------------------------ 6. Prediction history
def get_prediction_history(
    limit: int = 25,
    offset: int = 0,
    inference_type: Optional[str] = None,
    risk_tier: Optional[str] = None,
    q: Optional[str] = None,
) -> Dict[str, Any]:
    if not PREDICTION_LOG_PATH.exists():
        return {
            "total": 0,
            "filtered_count": 0,
            "limit": limit,
            "offset": offset,
            "counts_by_type": {},
            "malformed_lines_skipped": 0,
            "items": [],
            "source": _rel(PREDICTION_LOG_PATH),
        }

    entries: List[Dict[str, Any]] = []
    malformed = 0
    with open(PREDICTION_LOG_PATH, "r", encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if not s:
                continue
            try:
                raw = json.loads(s)
                entries.append(_recent_view(raw))
            except Exception:
                malformed += 1

    # Newest first; duplicate applicant IDs remain distinct events
    entries.reverse()
    counts_by_type = dict(Counter(e["inference_type"] for e in entries))

    filtered = entries
    if inference_type:
        it = inference_type.strip().upper()
        filtered = [e for e in filtered if e["inference_type"].upper() == it]
    if risk_tier:
        rt = risk_tier.strip().lower()
        filtered = [e for e in filtered if rt in e["risk_tier"].lower()]
    if q:
        ql = q.strip().lower()
        filtered = [e for e in filtered if ql in e["applicant_id"].lower()]

    return {
        "total": len(entries),
        "filtered_count": len(filtered),
        "limit": limit,
        "offset": offset,
        "counts_by_type": counts_by_type,
        "malformed_lines_skipped": malformed,
        "items": filtered[offset : offset + limit],
        "source": _rel(PREDICTION_LOG_PATH),
    }


# ------------------------------------------------------------------ 7. Model card
def get_model_card() -> Dict[str, Any]:
    card_raw = _load_json(MODEL_CARD_PATH, "model card")
    sanitized = _sanitize_paths(card_raw)

    split_data = _load_json(SPLIT_REPORT_PATH, "split report") if SPLIT_REPORT_PATH.exists() else {}
    total = split_data.get("splits", {}).get("total", {})
    sub_df = _load_csv(SUBGROUP_ANALYSIS_PATH, "subgroup analysis") if SUBGROUP_ANALYSIS_PATH.exists() else None
    overall_val = (
        sub_df[sub_df["subgroup_dimension"] == "Overall"].iloc[0]
        if sub_df is not None and not sub_df[sub_df["subgroup_dimension"] == "Overall"].empty
        else None
    )
    comp_df = _load_csv(MODEL_COMPARISON_PATH, "model comparison") if MODEL_COMPARISON_PATH.exists() else None
    cal_row = (
        comp_df[(comp_df["model"].astype(str).str.startswith("Calibrated")) & (comp_df["strategy"].astype(str).str.contains("1:5"))].iloc[0]
        if comp_df is not None and not comp_df.empty
        else None
    )

    ledger = [
        {
            "claim": "Total labelled applicants",
            "value": f"{int(total['rows']):,}" if "rows" in total else "unavailable",
            "artifact_path": _rel(SPLIT_REPORT_PATH),
            "partition": "Full labelled dataset",
            "sha256_prefix": _sha256_prefix(SPLIT_REPORT_PATH),
            "exists": SPLIT_REPORT_PATH.exists(),
        },
        {
            "claim": "Validation ROC-AUC / ECE (Phase 11 OOF)",
            "value": (
                f"{float(overall_val['roc_auc']):.4f} / {float(overall_val['ece']):.4f}"
                if overall_val is not None
                else "unavailable"
            ),
            "artifact_path": _rel(SUBGROUP_ANALYSIS_PATH),
            "partition": "Validation (N=46,127)",
            "sha256_prefix": _sha256_prefix(SUBGROUP_ANALYSIS_PATH),
            "exists": SUBGROUP_ANALYSIS_PATH.exists(),
        },
        {
            "claim": "Test ROC-AUC / PR-AUC (Phase 8 val-fit CSV)",
            "value": (
                f"{float(cal_row['roc_auc']):.4f} / {float(cal_row['pr_auc']):.4f}"
                if cal_row is not None
                else "unavailable"
            ),
            "artifact_path": _rel(MODEL_COMPARISON_PATH),
            "partition": "Test (Historical Access, N=46,127)",
            "sha256_prefix": _sha256_prefix(MODEL_COMPARISON_PATH),
            "exists": MODEL_COMPARISON_PATH.exists(),
        },
        {
            "claim": "Independent OOF calibration provenance",
            "value": "5-fold Stratified OOF on train (zero val/test rows accessed)",
            "artifact_path": _rel(PHASE11_CALIBRATION_METADATA_PATH),
            "partition": "Train (N=215,257)",
            "sha256_prefix": _sha256_prefix(PHASE11_CALIBRATION_METADATA_PATH),
            "exists": PHASE11_CALIBRATION_METADATA_PATH.exists(),
        },
        {
            "claim": "Re-scored frozen model metrics",
            "value": "6 variants × val & test (1,000 bootstrap resamples)",
            "artifact_path": _rel(FROZEN_MODEL_RESCORING_PATH),
            "partition": "Validation & Test (Historical Access)",
            "sha256_prefix": _sha256_prefix(FROZEN_MODEL_RESCORING_PATH),
            "exists": FROZEN_MODEL_RESCORING_PATH.exists(),
        },
    ]

    return {
        "model_card": sanitized,
        "evidence_ledger": ledger,
        "sanitization_note": "Absolute local filesystem paths are redacted from the served model card.",
        "source": _rel(MODEL_CARD_PATH),
    }


# ------------------------------------------------------------------ 8. Calibration bins
def get_calibration_bins(partition: str = "val", model_key: str = "tuned_xgb_iso_oof") -> Dict[str, Any]:
    if partition not in {"val", "test"}:
        raise HTTPException(status_code=422, detail="partition must be 'val' or 'test'")

    curves = _load_json(FROZEN_MODEL_CURVES_PATH, "frozen model curves")
    rescore = _load_json(FROZEN_MODEL_RESCORING_PATH, "frozen model rescoring")

    part_curves = curves.get(partition, {})
    if model_key not in part_curves:
        raise HTTPException(
            status_code=404,
            detail=f"Model key '{model_key}' not found in '{partition}'. Available: {list(part_curves.keys())}",
        )

    from api.app.routes.model import MODEL_VARIANT_META
    meta = MODEL_VARIANT_META.get(model_key, {"label": model_key, "artifact": model_key, "calibration_note": ""})
    rel_points = part_curves[model_key].get("reliability", [])
    bins = [
        {
            "bin_index": idx,
            "mean_predicted": round(float(pt[0]), 6),
            "observed_rate": round(float(pt[1]), 6),
            "count": int(pt[2]),
            "abs_gap": round(abs(float(pt[1]) - float(pt[0])), 6),
        }
        for idx, pt in enumerate(rel_points)
    ]

    pinfo = rescore.get("partitions", {}).get(partition, {})
    overall = pinfo.get("models", {}).get(model_key, {}).get("overall", {})

    comp_rows = []
    sources = [_rel(FROZEN_MODEL_CURVES_PATH), _rel(FROZEN_MODEL_RESCORING_PATH)]
    if CALIBRATION_COMPARISON_PATH.exists():
        df_cal = _load_csv(CALIBRATION_COMPARISON_PATH, "calibration comparison")
        sources.append(_rel(CALIBRATION_COMPARISON_PATH))
        comp_rows = [
            {
                "model": str(r["model"]),
                "calibration_method": str(r["calibration_method"]),
                "brier_score": float(r["brier_score"]),
                "log_loss": float(r["log_loss"]),
                "roc_auc": float(r["roc_auc"]),
                "pr_auc": float(r["pr_auc"]),
            }
            for _, r in df_cal.iterrows()
        ]

    return {
        "partition": partition,
        "model_key": model_key,
        "model_label": meta["label"],
        "artifact": meta["artifact"],
        "calibration_note": meta["calibration_note"],
        "sample_size": pinfo.get("n"),
        "ece": _opt_float(overall.get("ece")),
        "brier_score": _opt_float(overall.get("brier")),
        "log_loss": _opt_float(overall.get("log_loss")),
        "bins": bins,
        "historical_comparison_rows": comp_rows,
        "sources": sources,
    }
