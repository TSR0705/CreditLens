"""Typed Pydantic schemas for Milestone 2 read-only artifact endpoints."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel


# ------------------------------------------------------------------ 1. Decision curves
class DecisionThresholdRow(BaseModel):
    threshold: float
    c_fn: float
    c_fp: float
    cost_ratio: str
    total_cost: float
    cost_per_applicant: float
    tp: int
    fp: int
    tn: int
    fn: int
    approval_rate: float
    rejection_rate: float
    precision: float
    recall: float
    f1: float
    f2: float
    specificity: float
    balanced_accuracy: float


class CostAnalysisRow(BaseModel):
    threshold: float
    tn: int
    fp: int
    fn: int
    tp: int
    cost_1_1: float
    total_cost_1_1: float
    cost_1_2: float
    total_cost_1_2: float
    cost_1_5: float
    total_cost_1_5: float
    cost_1_10: float
    total_cost_1_10: float


class RiskBandSummary(BaseModel):
    band: str
    n: int
    share: float
    defaults: int
    default_rate: float
    mean_pred: float


class DecisionCurvesResponse(BaseModel):
    positive_class: str
    threshold_convention: str
    cost_assumption_disclosure: str
    evaluation_partition: str
    available_cost_ratios: List[str]
    selected_cost_ratio: Optional[str] = None
    optimal_by_ratio: Dict[str, DecisionThresholdRow]
    threshold_rows: List[DecisionThresholdRow]
    cost_matrix_rows: List[CostAnalysisRow]
    risk_bands_validation: List[RiskBandSummary]
    risk_bands_test: List[RiskBandSummary]
    sources: List[str]


# ------------------------------------------------------------------ 2. Experiments
class ExperimentRunRow(BaseModel):
    experiment_id: str
    experiment_name: str
    model_name: str
    feature_set: str
    imbalance_strategy: Optional[str] = None
    calibration_strategy: Optional[str] = None
    random_seed: Optional[int] = None
    feature_count: Optional[int] = None
    runtime_seconds: Optional[float] = None
    git_commit: Optional[str] = None
    execution_timestamp: Optional[str] = None
    experiment_status: str
    metrics: Dict[str, Optional[float]]


class AblationRow(BaseModel):
    config_key: str
    config_name: str
    experiment_type: str
    feature_count: int
    feature_groups: str
    roc_auc: float
    pr_auc: float
    log_loss: float
    brier_score: float
    delta_roc_auc_vs_full: float
    delta_pr_auc_vs_full: float
    delta_roc_auc_vs_app: float
    delta_pr_auc_vs_app: float
    roc_auc_ci_lower: Optional[float] = None
    roc_auc_ci_upper: Optional[float] = None
    fit_time_seconds: Optional[float] = None


class ShapStabilityRow(BaseModel):
    strategy: str
    retrains: int
    panel_size: int
    mean_kendall_tau: float
    top10_overlap: float
    jaccard_k3_mean: float
    jaccard_k4_mean: float
    jaccard_k5_mean: float
    risk_band_change_pct: float
    low_band_retention: float
    med_band_retention: float
    high_band_retention: float


class ExperimentsResponse(BaseModel):
    total_experiments: int
    filtered_count: int
    limit: int
    offset: int
    status_counts: Dict[str, int]
    available_experiment_names: List[str]
    available_models: List[str]
    experiments: List[ExperimentRunRow]
    ablation_results: List[AblationRow]
    shap_stability: List[ShapStabilityRow]
    sources: List[str]


# ------------------------------------------------------------------ 3. Subgroups
class SubgroupDetailRow(BaseModel):
    dimension: str
    subgroup_name: str
    sample_size: int
    population_share: float
    defaults: int
    default_rate: float
    roc_auc: Optional[float] = None
    roc_auc_ci: Optional[str] = None
    pr_auc: Optional[float] = None
    pr_auc_ci: Optional[str] = None
    brier_score: float
    brier_score_ci: Optional[str] = None
    ece: float
    ece_ci: Optional[str] = None
    precision_at_016: Optional[float] = None
    precision_ci: Optional[str] = None
    recall_at_016: Optional[float] = None
    recall_ci: Optional[str] = None
    flag_rate_at_016: Optional[float] = None
    fpr_at_016: Optional[float] = None
    audit_note: str


class SubgroupsResponse(BaseModel):
    evaluation_partition: str
    operating_threshold: float
    fairness_disclaimer: str
    available_dimensions: List[str]
    subgroups: List[SubgroupDetailRow]
    sources: List[str]


# ------------------------------------------------------------------ 4. Pipeline metrics
class TableIngestionMetric(BaseModel):
    table: str
    source_rows: int
    bronze_rows: int
    row_count_match: bool
    source_columns: int
    bronze_columns: int
    schema_match: bool
    bronze_size_mb: float
    duration_seconds: float
    status: str


class JoinAuditEntry(BaseModel):
    join: str
    spine: str
    feature_table: str
    join_key: str
    left_rows: int
    right_rows: int
    output_rows: int
    row_increase: int
    duration_seconds: float
    status: str


class SparkExecutionInfo(BaseModel):
    app_name: str
    master: str
    driver_memory: str
    shuffle_partitions: Optional[int] = None
    adaptive_enabled: Optional[bool] = None
    execution_note: str


class PipelineMetricsResponse(BaseModel):
    bronze_tables_count: int
    bronze_all_passed: bool
    bronze_total_rows: int
    bronze_total_size_mb: float
    bronze_runtime_seconds: float
    bronze_timestamp: Optional[str] = None
    bronze_tables: List[TableIngestionMetric]
    silver_tables_cleaned: int
    silver_all_passed: bool
    silver_total_rows: int
    silver_total_size_mb: float
    silver_runtime_seconds: float
    silver_transformations_count: int
    gold_joins: List[JoinAuditEntry]
    gold_zero_row_explosion: bool
    spark_execution: SparkExecutionInfo
    sources: List[str]


# ------------------------------------------------------------------ 5. Feature dictionary
class FeatureDictionaryEntry(BaseModel):
    feature_name: str
    data_type: str
    feature_family: str
    source_table: str
    derived_status: str
    ablation_group: str
    inclusion_exclusion_reason: str
    description: Optional[str] = None
    description_status: str
    used_by_frozen_model: bool


class FeatureDictionaryResponse(BaseModel):
    total_features: int
    filtered_count: int
    limit: int
    offset: int
    family_counts: Dict[str, int]
    source_table_counts: Dict[str, int]
    data_type_counts: Dict[str, int]
    features: List[FeatureDictionaryEntry]
    sources: List[str]


# ------------------------------------------------------------------ 6. Prediction history
class PredictionHistoryItem(BaseModel):
    applicant_id: str
    sk_id_curr: Optional[int] = None
    scored_at: str
    risk_tier: str
    probability: float
    probability_percent: str
    decision: str
    source: str
    model_version: str
    inference_type: str


class PredictionHistoryResponse(BaseModel):
    total: int
    filtered_count: int
    limit: int
    offset: int
    counts_by_type: Dict[str, int]
    malformed_lines_skipped: int
    items: List[PredictionHistoryItem]
    source: str


# ------------------------------------------------------------------ 7. Model card
class EvidenceLedgerEntry(BaseModel):
    claim: str
    value: str
    artifact_path: str
    partition: str
    sha256_prefix: Optional[str] = None
    exists: bool


class ModelCardResponse(BaseModel):
    model_card: Dict[str, Any]
    evidence_ledger: List[EvidenceLedgerEntry]
    sanitization_note: str
    source: str


# ------------------------------------------------------------------ 8. Calibration bins
class CalibrationBin(BaseModel):
    bin_index: int
    mean_predicted: float
    observed_rate: float
    count: int
    abs_gap: float


class CalibrationComparisonRow(BaseModel):
    model: str
    calibration_method: str
    brier_score: float
    log_loss: float
    roc_auc: float
    pr_auc: float


class CalibrationBinsResponse(BaseModel):
    partition: str
    model_key: str
    model_label: str
    artifact: str
    calibration_note: str
    sample_size: Optional[int] = None
    ece: Optional[float] = None
    brier_score: Optional[float] = None
    log_loss: Optional[float] = None
    bins: List[CalibrationBin]
    historical_comparison_rows: List[CalibrationComparisonRow]
    sources: List[str]
