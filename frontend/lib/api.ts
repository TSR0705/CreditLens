/**
 * Typed client for the CreditLens FastAPI backend.
 * There is deliberately no fallback data here: when the API is unreachable the UI
 * shows an error state instead of invented numbers.
 */
import type {
  ApplicantScore,
  ApplicantSearchHit,
  DefaultRateProfileData,
  ProfileDimension,
  ProjectOverviewData,
  RecentPredictionData,
} from "@/types";

const _rawEnvApiUrl =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
  "";

export const API_BASE_URL = _rawEnvApiUrl || "http://localhost:8000";

if (
  typeof window !== "undefined" &&
  !_rawEnvApiUrl &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1"
) {
  console.error(
    "[CreditLens] NEXT_PUBLIC_API_URL is not configured for this production host; requests will fail until set.",
  );
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { cache: "no-store", ...init });
  } catch {
    throw new ApiError(`Cannot reach the CreditLens API at ${API_BASE_URL}`, 0);
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* ignore */
    }
    throw new ApiError(detail || `Request failed (${res.status})`, res.status);
  }
  return (await res.json()) as T;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(`Cannot reach the CreditLens API at ${API_BASE_URL}`, 0);
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const b = await res.json();
      if (b?.detail) detail = typeof b.detail === "string" ? b.detail : JSON.stringify(b.detail);
    } catch {
      /* ignore */
    }
    throw new ApiError(detail || `Request failed (${res.status})`, res.status);
  }
  return (await res.json()) as T;
}

export function fetchProjectOverview(profile: ProfileDimension = "age") {
  return getJson<ProjectOverviewData>(`/api/project/overview?profile=${profile}`);
}

export function fetchDefaultRateProfile(dimension: ProfileDimension) {
  return getJson<DefaultRateProfileData>(`/api/project/default-rate-profile?dimension=${dimension}`);
}

export function fetchRecentPredictions(limit = 5) {
  return getJson<RecentPredictionData[]>(`/api/predictions/recent?limit=${limit}`);
}

export function searchApplicants(q: string, limit = 6) {
  return getJson<{ query: string; count: number; results: ApplicantSearchHit[] }>(
    `/api/applicants/search?q=${encodeURIComponent(q)}&limit=${limit}`,
  );
}

export function scoreApplicant(skIdCurr: number) {
  return getJson<ApplicantScore>(`/api/applicants/${skIdCurr}/score`);
}

export function predictLoanRisk(input: import("@/types").PredictRiskInput) {
  return postJson<import("@/types").PredictRiskResult>("/api/applicants/predict-risk", input);
}

export function fetchExampleApplicant() {
  return getJson<import("@/types").PredictRiskInput>("/api/applicants/example");
}

export function fetchResearchMetrics() {
  return getJson<import("@/types").ResearchMetricsData>("/api/research/metrics");
}

export function fetchModelCurves(partition: "val" | "test" = "val", modelKey = "tuned_xgb_iso_oof") {
  return getJson<import("@/types").ModelCurvesData>(
    `/api/model/curves?partition=${encodeURIComponent(partition)}&model_key=${encodeURIComponent(modelKey)}`,
  );
}

// ------------------------------------------------------------------ Milestone 2 Artifact APIs
export function fetchDecisionCurves(costRatio?: string) {
  const qs = costRatio ? `?cost_ratio=${encodeURIComponent(costRatio)}` : "";
  return getJson<import("@/types").DecisionCurvesData>(`/api/research/decision-curves${qs}`);
}

export function fetchExperiments(params?: {
  experiment_name?: string;
  model_name?: string;
  status?: string;
  limit?: number;
  offset?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.experiment_name) sp.set("experiment_name", params.experiment_name);
  if (params?.model_name) sp.set("model_name", params.model_name);
  if (params?.status) sp.set("status", params.status);
  if (params?.limit != null) sp.set("limit", String(params.limit));
  if (params?.offset != null) sp.set("offset", String(params.offset));
  const qs = sp.toString();
  return getJson<import("@/types").ExperimentsData>(`/api/research/experiments${qs ? `?${qs}` : ""}`);
}

export function fetchSubgroups(dimension?: string) {
  const qs = dimension ? `?dimension=${encodeURIComponent(dimension)}` : "";
  return getJson<import("@/types").SubgroupsData>(`/api/research/subgroups${qs}`);
}

export function fetchPipelineMetrics() {
  return getJson<import("@/types").PipelineMetricsData>("/api/data/pipeline-metrics");
}

export function fetchFeatureDictionary(params?: {
  q?: string;
  feature_family?: string;
  source_table?: string;
  data_type?: string;
  limit?: number;
  offset?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.feature_family) sp.set("feature_family", params.feature_family);
  if (params?.source_table) sp.set("source_table", params.source_table);
  if (params?.data_type) sp.set("data_type", params.data_type);
  if (params?.limit != null) sp.set("limit", String(params.limit));
  if (params?.offset != null) sp.set("offset", String(params.offset));
  const qs = sp.toString();
  return getJson<import("@/types").FeatureDictionaryData>(`/api/data/dictionary${qs ? `?${qs}` : ""}`);
}

export function fetchPredictionHistory(params?: {
  limit?: number;
  offset?: number;
  inference_type?: string;
  risk_tier?: string;
  q?: string;
}) {
  const sp = new URLSearchParams();
  if (params?.limit != null) sp.set("limit", String(params.limit));
  if (params?.offset != null) sp.set("offset", String(params.offset));
  if (params?.inference_type) sp.set("inference_type", params.inference_type);
  if (params?.risk_tier) sp.set("risk_tier", params.risk_tier);
  if (params?.q) sp.set("q", params.q);
  const qs = sp.toString();
  return getJson<import("@/types").PredictionHistoryData>(`/api/predictions/history${qs ? `?${qs}` : ""}`);
}

export function fetchCalibrationBins(partition: "val" | "test" = "val", modelKey = "tuned_xgb_iso_oof") {
  return getJson<import("@/types").CalibrationBinsData>(
    `/api/model/calibration-bins?partition=${encodeURIComponent(partition)}&model_key=${encodeURIComponent(modelKey)}`,
  );
}

export function fetchModelCard() {
  return getJson<import("@/types").ModelCardData>("/api/model/card");
}

export function apiDocsUrl() {
  return `${API_BASE_URL}/docs`;
}
