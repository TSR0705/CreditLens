/** Types mirrored from the FastAPI response models (api/app/schemas/project.py). */

export type BadgeType = "green" | "red" | "teal";
export type RiskTier = "Low Risk" | "Medium Risk" | "High Risk";
export type ProfileDimension = "age" | "credit" | "income";

export interface KPICardData {
  title: string;
  value: string;
  numeric_value: number;
  subtitle: string;
  trend: "up" | "down" | "neutral" | string;
  badge_type: BadgeType | string;
  source: string;
  sparkline: number[];
  sparkline_label: string;
}

export interface RiskFactorData {
  rank: number;
  feature: string;
  display_name: string;
  mean_abs_shap: number;
  mean_shap: number;
  direction: "increase" | "decrease" | "categorical" | string;
  rank_correlation: number | null;
}

export interface RecentPredictionData {
  applicant_id: string;
  sk_id_curr: number | null;
  scored_at: string;
  risk_tier: RiskTier | string;
  probability: number;
  probability_percent: string;
  decision: string;
  source: string;
  model_version?: string;
  inference_type?: "GENUINE_MODEL" | "ILLUSTRATIVE_ESTIMATE" | "SEEDED_SAMPLE" | string;
}

export interface ProfileBand {
  band: string;
  lower: number;
  upper: number;
  applicants: number;
  defaults: number;
  default_rate: number;
}

export interface DefaultRateProfileData {
  dimension: ProfileDimension | string;
  label: string;
  axis_title: string;
  feature: string;
  overall_default_rate: number;
  bands: ProfileBand[];
  peak_band: string | null;
  applicants_outside_bands: number;
  source: string;
}

export interface ApplicantDistributionData {
  total: number;
  non_default_count: number;
  non_default_percent: number;
  default_count: number;
  default_percent: number;
}

export interface ProjectOverviewData {
  project_name: string;
  subtitle: string;
  generated_at: string;
  total_applicants: number;
  total_defaults: number;
  default_rate: number;
  non_defaults: number;
  non_default_rate: number;
  model_roc_auc: number;
  model_pr_auc: number;
  model_ece: number;
  brier_score: number;
  model_version: string;
  kpis: KPICardData[];
  distribution: ApplicantDistributionData;
  default_rate_profile: DefaultRateProfileData;
  profile_dimensions: { key: string; label: string }[];
  top_risk_factors: RiskFactorData[];
  shap_context: { sample_size: number; partition: string; units: string; source: string };
  recent_predictions: RecentPredictionData[];
  key_takeaways: string[];
  data_sources: Record<string, string>;
}

export interface ApplicantSearchHit {
  sk_id_curr: number;
  applicant_id: string;
  source: "labelled" | "inference" | string;
}

export interface PredictRiskInput {
  age: number;
  annual_income: number;
  employment_type: string;
  loan_amount: number;
  loan_tenure_months: number;
  existing_obligations: number;
}

export interface RiskFactorImpactData {
  name: string;
  impact: number;
  direction: string;
}

export interface PredictRiskResult {
  applicant_id: string;
  default_probability: number;
  default_percentage: number;
  risk_tier: string;
  risk_category: string;
  confidence: string;
  model_used: string;
  decision: string;
  summary: string;
  risk_factors: RiskFactorImpactData[];
  inference_type?: "GENUINE_MODEL" | "ILLUSTRATIVE_HEURISTIC" | string;
  explanation_type?: "GENUINE_TREESHAP" | "ILLUSTRATIVE_HEURISTIC_FACTORS" | string;
  disclaimer?: string;
}

export interface ApplicantScore {
  applicant_id: string;
  sk_id_curr: number;
  default_probability: number;
  default_percentage: number;
  decision: "APPROVE" | "REJECT" | string;
  binary_prediction: number;
  risk_tier: "LOW" | "MEDIUM" | "HIGH" | string;
  threshold_used: number;
  model_version: string;
  partition: string;
  scored_at: string;
  amt_credit: number | null;
  amt_annuity: number | null;
  amt_income_total: number | null;
  code_gender: string | null;
  age_years: number | null;
  actual_target: number | null;
  inference_type?: "GENUINE_MODEL" | "ILLUSTRATIVE_HEURISTIC" | string;
  explanation_type?: "GENUINE_TREESHAP" | "GENUINE_MODEL_NO_SHAP" | "ILLUSTRATIVE_HEURISTIC_FACTORS" | string;
  model_used?: string;
  confidence?: string;
  disclaimer?: string | null;
  risk_factors?: RiskFactorImpactData[];
}

export interface ModelBenchmarkRow {
  model_name: string;
  configuration: string;
  evaluation_partition?: string | null;
  threshold: number;
  calibration: string;
  roc_auc: number;
  pr_auc: number;
  log_loss?: number | null;
  brier_score: number;
  ece: number;
  recall: number;
  precision: number;
  f1_score: number;
}

export interface ResearchMetricsData {
  project: string;
  validation_performance: {
    roc_auc: number;
    pr_auc: number;
    brier_score: number;
    ece: number;
    operating_threshold: number;
    precision_at_threshold: number;
    recall_at_threshold: number;
    source: string;
  };
  test_evaluation: {
    partition: string;
    model_name?: string;
    configuration?: string;
    threshold?: number;
    calibration?: string;
    roc_auc?: number;
    pr_auc?: number;
    log_loss?: number | null;
    brier_score?: number;
    ece?: number;
    recall?: number;
    precision?: number;
    f1_score?: number;
    note?: string;
  };
  benchmarks: ModelBenchmarkRow[];
  subgroups: Record<string, unknown>[];
}

export interface ModelCurvesData {
  partition: "val" | "test";
  model_key: string;
  model_label?: string;
  artifact?: string;
  calibration_note?: string;
  sample_size?: number | null;
  defaults?: number | null;
  metrics?: {
    roc_auc: number;
    pr_auc: number;
    brier: number;
    log_loss: number;
    ece: number;
  } | null;
  available_models: { key: string; label: string }[];
  source: string;
  fpr: number[];
  tpr: number[];
  recall: number[];
  precision: number[];
  reliability: [number, number, number][];
}

// ------------------------------------------------------------------ Milestone 2 Artifact APIs
export interface DecisionThresholdRow {
  threshold: number;
  c_fn: number;
  c_fp: number;
  cost_ratio: string;
  total_cost: number;
  cost_per_applicant: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  approval_rate: number;
  rejection_rate: number;
  precision: number;
  recall: number;
  f1: number;
  f2: number;
  specificity: number;
  balanced_accuracy: number;
}

export interface RiskBandSummary {
  band: string;
  n: number;
  share: number;
  defaults: number;
  default_rate: number;
  mean_pred: number;
}

export interface DecisionCurvesData {
  positive_class: string;
  threshold_convention: string;
  cost_assumption_disclosure: string;
  evaluation_partition: string;
  available_cost_ratios: string[];
  selected_cost_ratio: string | null;
  optimal_by_ratio: Record<string, DecisionThresholdRow>;
  threshold_rows: DecisionThresholdRow[];
  cost_matrix_rows: Record<string, number>[];
  risk_bands_validation: RiskBandSummary[];
  risk_bands_test: RiskBandSummary[];
  sources: string[];
}

export interface ExperimentRunRow {
  experiment_id: string;
  experiment_name: string;
  model_name: string;
  feature_set: string;
  imbalance_strategy: string | null;
  calibration_strategy: string | null;
  random_seed: number | null;
  feature_count: number | null;
  runtime_seconds: number | null;
  git_commit: string | null;
  execution_timestamp: string | null;
  experiment_status: string;
  metrics: Record<string, number | null>;
}

export interface AblationRow {
  config_key: string;
  config_name: string;
  experiment_type: string;
  feature_count: number;
  feature_groups: string;
  roc_auc: number;
  pr_auc: number;
  log_loss: number;
  brier_score: number;
  delta_roc_auc_vs_full: number;
  delta_pr_auc_vs_full: number;
  delta_roc_auc_vs_app: number;
  delta_pr_auc_vs_app: number;
  roc_auc_ci_lower: number | null;
  roc_auc_ci_upper: number | null;
  fit_time_seconds: number | null;
}

export interface ShapStabilityRow {
  strategy: string;
  retrains: number;
  panel_size: number;
  mean_kendall_tau: number;
  top10_overlap: number;
  jaccard_k3_mean: number;
  jaccard_k4_mean: number;
  jaccard_k5_mean: number;
  risk_band_change_pct: number;
  low_band_retention: number;
  med_band_retention: number;
  high_band_retention: number;
}

export interface ExperimentsData {
  total_experiments: number;
  filtered_count: number;
  limit: number;
  offset: number;
  status_counts: Record<string, number>;
  available_experiment_names: string[];
  available_models: string[];
  experiments: ExperimentRunRow[];
  ablation_results: AblationRow[];
  shap_stability: ShapStabilityRow[];
  sources: string[];
}

export interface SubgroupDetailRow {
  dimension: string;
  subgroup_name: string;
  sample_size: number;
  population_share: number;
  defaults: number;
  default_rate: number;
  roc_auc: number | null;
  roc_auc_ci: string | null;
  pr_auc: number | null;
  pr_auc_ci: string | null;
  brier_score: number;
  brier_score_ci: string | null;
  ece: number;
  ece_ci: string | null;
  precision_at_016: number | null;
  precision_ci: string | null;
  recall_at_016: number | null;
  recall_ci: string | null;
  flag_rate_at_016: number | null;
  fpr_at_016: number | null;
  audit_note: string;
}

export interface SubgroupsData {
  evaluation_partition: string;
  operating_threshold: number;
  fairness_disclaimer: string;
  available_dimensions: string[];
  subgroups: SubgroupDetailRow[];
  sources: string[];
}

export interface TableIngestionMetric {
  table: string;
  source_rows: number;
  bronze_rows: number;
  row_count_match: boolean;
  source_columns: number;
  bronze_columns: number;
  schema_match: boolean;
  bronze_size_mb: number;
  duration_seconds: number;
  status: string;
}

export interface JoinAuditEntry {
  join: string;
  spine: string;
  feature_table: string;
  join_key: string;
  left_rows: number;
  right_rows: number;
  output_rows: number;
  row_increase: number;
  duration_seconds: number;
  status: string;
}

export interface PipelineMetricsData {
  bronze_tables_count: number;
  bronze_all_passed: boolean;
  bronze_total_rows: number;
  bronze_total_size_mb: number;
  bronze_runtime_seconds: number;
  bronze_timestamp: string | null;
  bronze_tables: TableIngestionMetric[];
  silver_tables_cleaned: number;
  silver_all_passed: boolean;
  silver_total_rows: number;
  silver_total_size_mb: number;
  silver_runtime_seconds: number;
  silver_transformations_count: number;
  gold_joins: JoinAuditEntry[];
  gold_zero_row_explosion: boolean;
  spark_execution: {
    app_name: string;
    master: string;
    driver_memory: string;
    shuffle_partitions: number | null;
    adaptive_enabled: boolean | null;
    execution_note: string;
  };
  sources: string[];
}

export interface FeatureDictionaryEntry {
  feature_name: string;
  data_type: string;
  feature_family: string;
  source_table: string;
  derived_status: string;
  ablation_group: string;
  inclusion_exclusion_reason: string;
  description: string | null;
  description_status: string;
  used_by_frozen_model: boolean;
}

export interface FeatureDictionaryData {
  total_features: number;
  filtered_count: number;
  limit: number;
  offset: number;
  family_counts: Record<string, number>;
  source_table_counts: Record<string, number>;
  data_type_counts: Record<string, number>;
  features: FeatureDictionaryEntry[];
  sources: string[];
}

export interface PredictionHistoryData {
  total: number;
  filtered_count: number;
  limit: number;
  offset: number;
  counts_by_type: Record<string, number>;
  malformed_lines_skipped: number;
  items: RecentPredictionData[];
  source: string;
}

export interface CalibrationBinItem {
  bin_index: number;
  mean_predicted: number;
  observed_rate: number;
  count: number;
  abs_gap: number;
}

export interface CalibrationBinsData {
  partition: "val" | "test";
  model_key: string;
  model_label: string;
  artifact: string;
  calibration_note: string;
  sample_size: number | null;
  ece: number | null;
  brier_score: number | null;
  log_loss: number | null;
  bins: CalibrationBinItem[];
  historical_comparison_rows: {
    model: string;
    calibration_method: string;
    brier_score: number;
    log_loss: number;
    roc_auc: number;
    pr_auc: number;
  }[];
  sources: string[];
}

export interface ModelCardData {
  model_card: Record<string, unknown>;
  evidence_ledger: {
    claim: string;
    value: string;
    artifact_path: string;
    partition: string;
    sha256_prefix: string | null;
    exists: boolean;
  }[];
  sanitization_note: string;
  source: string;
}
