"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  GitCommitHorizontal,
  Info,
  Loader2,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";
import { ApiError, fetchExperiments } from "@/lib/api";
import type { AblationRow, ExperimentRunRow, ExperimentsData } from "@/types";

type FamilyCode = "ALL" | "E1" | "E3" | "E4" | "E5" | "E7" | "EVAL" | "OTHER";
type SplitFilter = "ALL" | "VALIDATION" | "TEST_HOLDOUT" | "STABILITY_PANEL";
type AblationView = "incremental" | "leave_one_group_out" | "all";

function getFamilyCode(run: ExperimentRunRow): Exclude<FamilyCode, "ALL"> {
  const id = run.experiment_id.toUpperCase();
  if (id.startsWith("E1_")) return "E1";
  if (id.startsWith("E3_")) return "E3";
  if (id.startsWith("E4_")) return "E4";
  if (id.startsWith("E5_")) return "E5";
  if (id.startsWith("E7_")) return "E7";
  if (id.startsWith("EVAL_")) return "EVAL";
  return "OTHER";
}

function getSplitInfo(run: ExperimentRunRow): {
  key: Exclude<SplitFilter, "ALL">;
  label: string;
  badgeClass: string;
  note: string;
} {
  const fam = getFamilyCode(run);
  if (fam === "EVAL") {
    return {
      key: "TEST_HOLDOUT",
      label: "Test Holdout (Historical)",
      badgeClass: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECDCA]",
      note: "Final holdout test split (historically accessed). Do not compare directly with validation-split rows.",
    };
  }
  if (fam === "E5") {
    return {
      key: "STABILITY_PANEL",
      label: "5K Stability Panel",
      badgeClass: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
      note: "15 retrains evaluated on a 5,000-applicant explanation stability panel (metrics stored in e5_shap_stability.csv).",
    };
  }
  return {
    key: "VALIDATION",
    label: "Validation Split*",
    badgeClass: "bg-[#EAF5EE] text-[#158444] border-[#C6DFCD]",
    note: "Validation/research split inferred from experiment family (*experiment_registry.csv has no explicit split column).",
  };
}

function getStatusBadge(status: string): { label: string; className: string; icon: React.ReactNode } {
  const norm = status.trim().toUpperCase();
  if (norm === "COMPLETED" || norm === "COMPLETE" || norm === "SUCCESS") {
    return {
      label: status,
      className: "bg-[#E0F9E6] text-[#158444] border-[#B6EAC4]",
      icon: <CheckCircle2 className="w-3 h-3" />,
    };
  }
  if (norm === "FAILED" || norm === "ERROR") {
    return {
      label: status,
      className: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECDCA]",
      icon: <XCircle className="w-3 h-3" />,
    };
  }
  return {
    label: status || "UNKNOWN",
    className: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    icon: <Clock className="w-3 h-3" />,
  };
}

function fmtNum(val: number | null | undefined, digits = 4): string {
  if (val == null || Number.isNaN(val)) return "—";
  return val.toFixed(digits);
}

function renderKeyMetrics(run: ExperimentRunRow) {
  const fam = getFamilyCode(run);
  const m = run.metrics;

  if (fam === "E3") {
    return (
      <div className="space-y-0.5 tabular-nums text-[11.5px]">
        <div>
          <span className="text-[#89938D]">Uncal AUC:</span>{" "}
          <span className="font-semibold text-[#111613]">{fmtNum(m.uncal_roc_auc)}</span>
          <span className="text-[#89938D]"> · PR:</span>{" "}
          <span className="text-[#555E57]">{fmtNum(m.uncal_pr_auc)}</span>
        </div>
        <div>
          <span className="text-[#89938D]">Cal AUC:</span>{" "}
          <span className="font-semibold text-[#158444]">{fmtNum(m.cal_roc_auc)}</span>
          <span className="text-[#89938D]"> · ECE:</span>{" "}
          <span className="text-[#555E57]">{fmtNum(m.cal_ece, 4)}</span>
        </div>
      </div>
    );
  }

  if (fam === "E4") {
    return (
      <div className="space-y-0.5 tabular-nums text-[11.5px]">
        <div>
          <span className="text-[#89938D]">τ*:</span>{" "}
          <span className="font-semibold text-[#111613]">{fmtNum(m.optimal_threshold, 2)}</span>
          <span className="text-[#89938D]"> · Cost/app:</span>{" "}
          <span className="font-semibold text-[#158444]">{fmtNum(m.min_cost_per_applicant, 4)}</span>
        </div>
        <div>
          <span className="text-[#89938D]">Recall:</span>{" "}
          <span className="text-[#555E57]">
            {m.recall_at_optimal != null ? `${(m.recall_at_optimal * 100).toFixed(1)}%` : "—"}
          </span>
          <span className="text-[#89938D]"> · Appr:</span>{" "}
          <span className="text-[#555E57]">
            {m.approval_rate != null ? `${(m.approval_rate * 100).toFixed(1)}%` : "—"}
          </span>
        </div>
      </div>
    );
  }

  if (fam === "E5") {
    return (
      <span className="text-[11px] text-[#0369A1] font-medium">
        Rank stability metrics in E5 table below
      </span>
    );
  }

  return (
    <div className="space-y-0.5 tabular-nums text-[11.5px]">
      <div>
        <span className="text-[#89938D]">ROC-AUC:</span>{" "}
        <span className="font-semibold text-[#111613]">{fmtNum(m.roc_auc)}</span>
      </div>
      <div>
        <span className="text-[#89938D]">PR-AUC:</span>{" "}
        <span className="text-[#555E57]">{fmtNum(m.pr_auc)}</span>
        <span className="text-[#89938D]"> · Brier:</span>{" "}
        <span className="text-[#555E57]">{fmtNum(m.brier_score)}</span>
      </div>
    </div>
  );
}

export default function ExperimentsPage() {
  const [data, setData] = useState<ExperimentsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [query, setQuery] = useState("");
  const [familyFilter, setFamilyFilter] = useState<FamilyCode>("ALL");
  const [modelFilter, setModelFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [splitFilter, setSplitFilter] = useState<SplitFilter>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [ablationView, setAblationView] = useState<AblationView>("incremental");

  useEffect(() => {
    let cancelled = false;
    fetchExperiments({ limit: 100 })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load experiment registry artifacts.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredRuns = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.experiments.filter((run) => {
      if (familyFilter !== "ALL" && getFamilyCode(run) !== familyFilter) return false;
      if (modelFilter !== "ALL" && run.model_name !== modelFilter) return false;
      if (statusFilter !== "ALL" && run.experiment_status.toUpperCase() !== statusFilter) return false;
      if (splitFilter !== "ALL" && getSplitInfo(run).key !== splitFilter) return false;
      if (q) {
        const hay = [
          run.experiment_id,
          run.experiment_name,
          run.model_name,
          run.feature_set,
          run.imbalance_strategy ?? "",
          run.calibration_strategy ?? "",
          run.git_commit ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, query, familyFilter, modelFilter, statusFilter, splitFilter]);

  const splitBreakdown = useMemo(() => {
    if (!data) return { val: 0, test: 0, panel: 0 };
    return data.experiments.reduce(
      (acc, r) => {
        const k = getSplitInfo(r).key;
        if (k === "VALIDATION") acc.val += 1;
        else if (k === "TEST_HOLDOUT") acc.test += 1;
        else acc.panel += 1;
        return acc;
      },
      { val: 0, test: 0, panel: 0 }
    );
  }, [data]);

  const filteredHasMixedSplits = useMemo(() => {
    const keys = new Set(filteredRuns.map((r) => getSplitInfo(r).key));
    return keys.size > 1;
  }, [filteredRuns]);

  const reproSummary = useMemo(() => {
    if (!data) return { seeds: [] as string[], commits: [] as string[], completed: 0, nonCompleted: 0 };
    const seeds = Array.from(new Set(data.experiments.map((r) => (r.random_seed != null ? String(r.random_seed) : "—"))));
    const commits = Array.from(
      new Set(data.experiments.map((r) => (r.git_commit ? r.git_commit.slice(0, 8) : "—")))
    );
    const completed = Object.entries(data.status_counts).reduce(
      (sum, [k, v]) => (k.toUpperCase() === "COMPLETED" ? sum + v : sum),
      0
    );
    const nonCompleted = data.total_experiments - completed;
    return { seeds, commits, completed, nonCompleted };
  }, [data]);

  const filteredAblation: AblationRow[] = useMemo(() => {
    if (!data) return [];
    if (ablationView === "all") return data.ablation_results;
    if (ablationView === "incremental") {
      return data.ablation_results.filter((r) => r.experiment_type === "incremental" || r.config_key === "full_all_tables");
    }
    return data.ablation_results.filter((r) => r.experiment_type === "leave_one_group_out" || r.config_key === "full_all_tables");
  }, [data, ablationView]);

  // Ablation Plotly chart (ROC-AUC with 95% bootstrap CIs)
  const ablationPlotData: Data[] = useMemo(() => {
    if (filteredAblation.length === 0) return [];
    const rows = filteredAblation.slice().sort((a, b) => a.roc_auc - b.roc_auc);
    const errPlus = rows.map((r) =>
      r.roc_auc_ci_upper != null ? Math.max(0, r.roc_auc_ci_upper - r.roc_auc) : 0
    );
    const errMinus = rows.map((r) =>
      r.roc_auc_ci_lower != null ? Math.max(0, r.roc_auc - r.roc_auc_ci_lower) : 0
    );
    const hasCi = rows.some((r) => r.roc_auc_ci_lower != null && r.roc_auc_ci_upper != null);

    return [
      {
        type: "bar",
        orientation: "h",
        y: rows.map((r) => r.config_name),
        x: rows.map((r) => r.roc_auc),
        marker: {
          color: rows.map((r) =>
            r.config_key === "full_all_tables"
              ? "#10543A"
              : r.experiment_type === "leave_one_group_out"
              ? "#0284C7"
              : "#158444"
          ),
          line: { width: 0 },
        },
        error_x: hasCi
          ? {
              type: "data",
              symmetric: false,
              array: errPlus,
              arrayminus: errMinus,
              color: "#111613",
              thickness: 1.3,
              width: 3,
            }
          : undefined,
        customdata: rows.map((r) => [
          r.feature_count,
          r.pr_auc.toFixed(4),
          r.delta_roc_auc_vs_full.toFixed(4),
          r.roc_auc_ci_lower != null ? r.roc_auc_ci_lower.toFixed(4) : "—",
          r.roc_auc_ci_upper != null ? r.roc_auc_ci_upper.toFixed(4) : "—",
        ]),
        hovertemplate:
          "<b>%{y}</b><br>ROC-AUC: %{x:.4f} (95% CI: %{customdata[3]}–%{customdata[4]})<br>PR-AUC: %{customdata[1]}<br>Features: %{customdata[0]} · Δ vs Full: %{customdata[2]}<extra></extra>",
        name: "ROC-AUC",
      },
    ];
  }, [filteredAblation]);

  const ablationLayout: Partial<Layout> = useMemo(() => {
    if (filteredAblation.length === 0) return {};
    const lows = filteredAblation.map((r) => r.roc_auc_ci_lower ?? r.roc_auc);
    const highs = filteredAblation.map((r) => r.roc_auc_ci_upper ?? r.roc_auc);
    const minX = Math.max(0.5, Math.min(...lows) - 0.008);
    const maxX = Math.min(1.0, Math.max(...highs) + 0.006);
    return {
      margin: { l: 16, r: 24, t: 16, b: 48 },
      xaxis: {
        title: { text: "Validation ROC-AUC (with 95% Bootstrap CI)", font: { size: 11, color: "#2F3731" } },
        range: [minX, maxX],
        gridcolor: "#EEF1EE",
        tickfont: { size: 9.5, color: "#89938D" },
        fixedrange: true,
      },
      yaxis: {
        automargin: true,
        tickfont: { size: 10.5, color: "#111613" },
        fixedrange: true,
      },
      hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11 } },
      showlegend: false,
    };
  }, [filteredAblation]);

  // E5 SHAP Stability Plotly chart
  const stabilityPlotData: Data[] = useMemo(() => {
    if (!data || data.shap_stability.length === 0) return [];
    const metrics = [
      { key: "mean_kendall_tau", label: "Kendall's τ" },
      { key: "top10_overlap", label: "Top-10 Overlap" },
      { key: "jaccard_k3_mean", label: "Jaccard K=3" },
      { key: "jaccard_k4_mean", label: "Jaccard K=4" },
      { key: "jaccard_k5_mean", label: "Jaccard K=5" },
    ] as const;

    const colors = ["#158444", "#DC2626", "#0284C7"];
    return data.shap_stability.map((s, idx) => ({
      type: "bar",
      name: s.strategy,
      x: metrics.map((m) => m.label),
      y: metrics.map((m) => s[m.key]),
      marker: { color: colors[idx % colors.length] },
      hovertemplate: `<b>${s.strategy}</b><br>%{x}: %{y:.4f}<extra></extra>`,
    }));
  }, [data]);

  const stabilityLayout: Partial<Layout> = {
    barmode: "group",
    margin: { l: 44, r: 16, t: 16, b: 48 },
    legend: { orientation: "h", y: -0.22, font: { size: 10.5, color: "#111613" } },
    yaxis: {
      title: { text: "Stability Score (0–1)", font: { size: 10.5, color: "#555E57" } },
      range: [0, 1.02],
      gridcolor: "#EEF1EE",
      tickfont: { size: 9.5, color: "#89938D" },
      fixedrange: true,
    },
    xaxis: {
      tickfont: { size: 10, color: "#111613" },
      fixedrange: true,
    },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11 } },
  };

  function resetFilters() {
    setQuery("");
    setFamilyFilter("ALL");
    setModelFilter("ALL");
    setStatusFilter("ALL");
    setSplitFilter("ALL");
  }

  if (loading) {
    return (
      <div className="cl-card p-10 bg-white flex items-center justify-center gap-3 text-sm text-[#555E57]">
        <Loader2 className="w-4 h-4 animate-spin text-[#158444]" />
        <span>Loading recorded experiment registry and ablation artifacts…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
          Research Experiment Explorer
        </h1>
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error || "Experiment registry artifacts are unavailable from the backend."}
        </div>
      </div>
    );
  }

  const allStatuses = Array.from(new Set([...Object.keys(data.status_counts).map((s) => s.toUpperCase()), "FAILED", "INCOMPLETE"]));
  const familyOptions: { value: FamilyCode; label: string }[] = [
    { value: "ALL", label: "All Families" },
    { value: "E1", label: "E1 — Feature Ablation" },
    { value: "E3", label: "E3 — Imbalance Analysis" },
    { value: "E4", label: "E4 — Cost-Sensitive" },
    { value: "E5", label: "E5 — SHAP Stability" },
    { value: "E7", label: "E7 — Subgroup Audit" },
    { value: "EVAL", label: "EVAL — Holdout Test" },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Research Experiment Explorer
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Inspect the recorded experiment registry, feature-family ablations (E1), imbalance strategies (E3), and SHAP stability (E5).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#158444] text-[11px] font-semibold self-start whitespace-nowrap shrink-0">
          <ClipboardList className="w-3.5 h-3.5" />
          {data.total_experiments} Recorded Runs
        </span>
      </div>

      {/* Scientific Comparability & Metadata Disclosure */}
      <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-3 text-[11.5px] text-[#854D0E] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p>
            <strong>Evaluation-Split Comparability Notice:</strong>{" "}
            <span className="font-mono text-[11px]">experiment_registry.csv</span> records no dedicated split column; split badges below are
            inferred transparently from experiment family (<strong>EVAL_Final_Holdout_Evaluation</strong> = Test Holdout, historical access;{" "}
            <strong>E1/E3/E4/E7</strong> = Validation split; <strong>E5</strong> = 5,000-applicant stability panel). Do not directly compare metrics
            across different splits, calibration regimes (<span className="font-mono text-[11px]">uncalibrated</span> vs{" "}
            <span className="font-mono text-[11px]">isotonic_internal_train</span> vs <span className="font-mono text-[11px]">isotonic</span>), or metric types.
          </p>
          <p className="text-[#92400E]/90">
            <strong>Verbatim Records:</strong> Historical results are read-only and never modified. Blank CSV cells (such as{" "}
            <span className="font-mono text-[11px]">imbalance_strategy</span> on four <span className="font-mono text-[11px]">E3_*_None</span> runs) and
            absent scalar metrics (on E5) are shown as <span className="font-mono">—</span> rather than fabricated.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Total Registry Runs</p>
          <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
            {data.total_experiments}
          </p>
          <p className="text-[11px] text-[#555E57] mt-1.5">
            From <span className="font-mono text-[10.5px]">experiment_registry.csv</span>
          </p>
        </div>

        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Run Status Breakdown</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-[24px] font-extrabold text-[#158444] tabular-nums leading-none">
              {reproSummary.completed}
            </span>
            <span className="text-[11.5px] font-semibold text-[#158444]">Completed</span>
          </div>
          <p className="text-[11px] text-[#555E57] mt-1.5 tabular-nums">
            Failed / Incomplete: <strong>{reproSummary.nonCompleted}</strong>
          </p>
        </div>

        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Experiment Families / Models</p>
          <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
            {data.available_experiment_names.length}
          </p>
          <p className="text-[11px] text-[#555E57] mt-1.5">
            Named configs across {data.available_models.length} model variants
          </p>
        </div>

        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Splits Represented (Inferred)</p>
          <p className="text-[13px] font-bold text-[#111613] mt-1.5 tabular-nums leading-snug">
            <span className="text-[#158444]">{splitBreakdown.val} Val</span> ·{" "}
            <span className="text-[#0369A1]">{splitBreakdown.panel} 5K Panel</span> ·{" "}
            <span className="text-[#B91C1C]">{splitBreakdown.test} Test</span>
          </p>
          <p className="text-[10.5px] text-[#89938D] mt-1.5 flex items-center gap-1 truncate" title={`Seeds: ${reproSummary.seeds.join(", ")} | Commits: ${reproSummary.commits.join(", ")}`}>
            <GitCommitHorizontal className="w-3 h-3 shrink-0" />
            Seed {reproSummary.seeds.join(",")} · {reproSummary.commits.join(", ")}
          </p>
        </div>
      </div>

      {/* Section 1: Experiment Registry Table */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold text-[#111613]">
              Experiment Registry ({filteredRuns.length} of {data.total_experiments})
            </h2>
            <p className="text-[11.5px] text-[#89938D] mt-0.5">
              Click any row to expand full recorded metrics, commit hash, runtime, and configuration metadata.
            </p>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#D5DDD7] hover:bg-[#F4F7F4] text-[11px] font-semibold text-[#555E57] transition-colors self-start md:self-auto cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Filters
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#89938D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, commit, feature set…"
              aria-label="Search experiment registry"
              className="w-full pl-8 pr-3 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#158444]/30 focus:border-[#158444]"
            />
          </div>

          <select
            value={familyFilter}
            onChange={(e) => setFamilyFilter(e.target.value as FamilyCode)}
            aria-label="Filter by experiment family"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613] focus:outline-none focus:ring-2 focus:ring-[#158444]/30"
          >
            {familyOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value)}
            aria-label="Filter by model"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613] focus:outline-none focus:ring-2 focus:ring-[#158444]/30"
          >
            <option value="ALL">All Models</option>
            {data.available_models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={splitFilter}
            onChange={(e) => setSplitFilter(e.target.value as SplitFilter)}
            aria-label="Filter by evaluation split"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613] focus:outline-none focus:ring-2 focus:ring-[#158444]/30"
          >
            <option value="ALL">All Evaluation Splits</option>
            <option value="VALIDATION">Validation Split Only</option>
            <option value="TEST_HOLDOUT">Test Holdout Only (Historical)</option>
            <option value="STABILITY_PANEL">5K Stability Panel Only (E5)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613] focus:outline-none focus:ring-2 focus:ring-[#158444]/30"
          >
            <option value="ALL">All Statuses</option>
            {allStatuses.map((s) => (
              <option key={s} value={s}>
                {s} ({data.status_counts[s] ?? 0})
              </option>
            ))}
          </select>
        </div>

        {/* Mixed-split warning banner */}
        {filteredHasMixedSplits && (
          <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-[11px] text-[#92400E] flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              <strong>Mixed splits visible:</strong> Filter by a single evaluation split before comparing metric values directly.
            </span>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-[#EEF2EE]">
          <table className="w-full text-left border-collapse text-[12px] min-w-[920px]">
            <thead>
              <tr className="bg-[#F8FAF8] border-b border-[#E5EAE6] text-[10.5px] font-semibold text-[#555E57] uppercase tracking-wide">
                <th className="py-2.5 px-3">Experiment ID</th>
                <th className="py-2.5 px-2.5">Model / Feature Set</th>
                <th className="py-2.5 px-2.5">Split (Inferred)</th>
                <th className="py-2.5 px-2.5">Configuration</th>
                <th className="py-2.5 px-2.5">Key Recorded Metrics</th>
                <th className="py-2.5 px-2.5">Status</th>
                <th className="py-2.5 px-3 text-right">Repro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EE]">
              {filteredRuns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#89938D] text-[12px]">
                    No experiment runs match the current filters (note: {reproSummary.nonCompleted} failed/incomplete runs exist in the registry).
                  </td>
                </tr>
              ) : (
                filteredRuns.map((run) => {
                  const fam = getFamilyCode(run);
                  const split = getSplitInfo(run);
                  const st = getStatusBadge(run.experiment_status);
                  const isOpen = expandedId === run.experiment_id;
                  const nonNullMetrics = Object.entries(run.metrics).filter(([, v]) => v != null);

                  return (
                    <React.Fragment key={run.experiment_id}>
                      <tr
                        onClick={() => setExpandedId(isOpen ? null : run.experiment_id)}
                        className={`cursor-pointer transition-colors ${isOpen ? "bg-[#F4FAF6]" : "hover:bg-[#FAFBF9]"}`}
                      >
                        <td className="py-2.5 px-3 align-top">
                          <div className="flex items-start gap-1.5">
                            {isOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 text-[#158444] shrink-0 mt-0.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-[#89938D] shrink-0 mt-0.5" />
                            )}
                            <div>
                              <span className="font-mono text-[11.5px] font-bold text-[#111613] block">
                                {run.experiment_id}
                              </span>
                              <span className="inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EEF2EE] text-[#555E57]">
                                {fam}
                              </span>{" "}
                              <span className="text-[10.5px] text-[#89938D]">{run.experiment_name}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          <div className="font-semibold text-[#111613]">{run.model_name}</div>
                          <div className="text-[10.5px] text-[#89938D] font-mono">
                            {run.feature_set} ({run.feature_count ?? "—"} feats)
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          <span
                            title={split.note}
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10.5px] font-semibold whitespace-nowrap ${split.badgeClass}`}
                          >
                            {split.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 align-top text-[11px] text-[#555E57] space-y-0.5">
                          <div>
                            <span className="text-[#89938D]">Imb:</span>{" "}
                            <span title={run.imbalance_strategy == null ? "Blank cell in experiment_registry.csv" : undefined}>
                              {run.imbalance_strategy ?? "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#89938D]">Cal:</span>{" "}
                            <span className="font-mono text-[10.5px]">{run.calibration_strategy ?? "—"}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top">{renderKeyMetrics(run)}</td>
                        <td className="py-2.5 px-2.5 align-top">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${st.className}`}
                          >
                            {st.icon}
                            {st.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top text-right tabular-nums text-[11px] text-[#555E57] whitespace-nowrap">
                          <div>{run.runtime_seconds != null ? `${run.runtime_seconds.toFixed(1)}s` : "—"}</div>
                          <div className="font-mono text-[10px] text-[#89938D]">
                            {run.git_commit ? run.git_commit.slice(0, 8) : "—"}
                          </div>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-[#FAFBF9]">
                          <td colSpan={7} className="px-6 py-4 border-t border-[#E5EAE6]">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-[11.5px]">
                              <div className="lg:col-span-5 space-y-1.5">
                                <h4 className="font-bold text-[#111613] text-[12px]">Configuration &amp; Provenance</h4>
                                <p>
                                  <span className="text-[#89938D]">Split note:</span> {split.note}
                                </p>
                                <p>
                                  <span className="text-[#89938D]">Random seed:</span>{" "}
                                  <span className="font-mono font-semibold">{run.random_seed ?? "—"}</span>
                                </p>
                                <p>
                                  <span className="text-[#89938D]">Git commit:</span>{" "}
                                  <span className="font-mono break-all">{run.git_commit ?? "—"}</span>
                                </p>
                                <p>
                                  <span className="text-[#89938D]">Executed (UTC):</span>{" "}
                                  <span className="font-mono">{run.execution_timestamp ?? "—"}</span>
                                </p>
                                <p>
                                  <span className="text-[#89938D]">Imbalance strategy:</span>{" "}
                                  {run.imbalance_strategy ?? "— (blank in experiment_registry.csv)"}
                                </p>
                              </div>

                              <div className="lg:col-span-7">
                                <h4 className="font-bold text-[#111613] text-[12px] mb-1.5">
                                  Recorded Non-Null Metrics ({nonNullMetrics.length})
                                </h4>
                                {nonNullMetrics.length === 0 ? (
                                  <p className="text-[#89938D] italic">
                                    No scalar metric columns recorded in experiment_registry.csv for this run.
                                    {fam === "E5" ? " See E5 SHAP Stability section below." : ""}
                                  </p>
                                ) : (
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {nonNullMetrics.map(([k, v]) => (
                                      <div key={k} className="rounded-lg border border-[#E5EAE6] bg-white px-2.5 py-1.5">
                                        <p className="text-[10px] font-mono text-[#89938D] truncate" title={k}>
                                          {k}
                                        </p>
                                        <p className="text-[12.5px] font-bold text-[#111613] tabular-nums">
                                          {typeof v === "number" ? (Number.isInteger(v) ? v.toLocaleString() : v.toFixed(6)) : "—"}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </article>

      {/* Section 2: E1 Feature-Family Ablation */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-[#111613]">
              E1 — Feature-Family Ablation (Validation Split)
            </h2>
            <p className="text-[11.5px] text-[#89938D] mt-0.5">
              Uncalibrated XGBoost (seed 42) across incremental additions and leave-one-group-out drops · Source:{" "}
              <span className="font-mono">reports/ablation_results.csv</span>.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#D5DDD7] bg-[#F8FAF8] p-0.5 self-start shrink-0 whitespace-nowrap">
            {[
              { id: "incremental" as const, label: "Incremental" },
              { id: "leave_one_group_out" as const, label: "Leave-One-Out" },
              { id: "all" as const, label: "All 13" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAblationView(tab.id)}
                className={`px-3 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  ablationView === tab.id ? "bg-[#158444] text-white" : "text-[#555E57] hover:text-[#111613]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <PlotlyChart
          data={ablationPlotData}
          layout={ablationLayout}
          className={`w-full ${ablationView === "all" ? "h-[380px]" : "h-[280px]"}`}
        />

        <div className="overflow-x-auto rounded-xl border border-[#EEF2EE]">
          <table className="w-full text-left border-collapse text-[12px] min-w-[780px]">
            <thead>
              <tr className="bg-[#F8FAF8] border-b border-[#E5EAE6] text-[10.5px] font-semibold text-[#555E57]">
                <th className="py-2 px-3">Configuration</th>
                <th className="py-2 px-2 text-right">Feats</th>
                <th className="py-2 px-2 text-right">ROC-AUC (95% CI)</th>
                <th className="py-2 px-2 text-right">PR-AUC</th>
                <th className="py-2 px-2 text-right">ΔROC vs App</th>
                <th className="py-2 px-2 text-right">ΔROC vs Full</th>
                <th className="py-2 px-2 text-right">Log Loss</th>
                <th className="py-2 px-2 text-right">Brier</th>
                <th className="py-2 px-3 text-right">Fit Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EE] tabular-nums">
              {filteredAblation.map((row) => {
                const isFull = row.config_key === "full_all_tables";
                return (
                  <tr key={row.config_key} className={isFull ? "bg-[#EAF5EE]/60 font-semibold" : "hover:bg-[#FAFBF9]"}>
                    <td className="py-2 px-3 font-medium text-[#111613]">
                      {row.config_name}
                      <span className="block text-[10px] text-[#89938D] font-mono">{row.feature_groups}</span>
                    </td>
                    <td className="py-2 px-2 text-right">{row.feature_count}</td>
                    <td className="py-2 px-2 text-right">
                      <span className="font-bold text-[#111613]">{row.roc_auc.toFixed(4)}</span>
                      {row.roc_auc_ci_lower != null && row.roc_auc_ci_upper != null && (
                        <span className="block text-[10px] text-[#89938D]">
                          [{row.roc_auc_ci_lower.toFixed(4)}, {row.roc_auc_ci_upper.toFixed(4)}]
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right">{row.pr_auc.toFixed(4)}</td>
                    <td className={`py-2 px-2 text-right ${row.delta_roc_auc_vs_app > 0 ? "text-[#158444]" : "text-[#555E57]"}`}>
                      {row.delta_roc_auc_vs_app >= 0 ? "+" : ""}
                      {row.delta_roc_auc_vs_app.toFixed(4)}
                    </td>
                    <td className={`py-2 px-2 text-right ${row.delta_roc_auc_vs_full < -0.005 ? "text-[#B91C1C]" : "text-[#555E57]"}`}>
                      {row.delta_roc_auc_vs_full >= 0 ? "+" : ""}
                      {row.delta_roc_auc_vs_full.toFixed(4)}
                    </td>
                    <td className="py-2 px-2 text-right text-[#555E57]">{row.log_loss.toFixed(4)}</td>
                    <td className="py-2 px-2 text-right text-[#555E57]">{row.brier_score.toFixed(4)}</td>
                    <td className="py-2 px-3 text-right text-[#89938D]">
                      {row.fit_time_seconds != null ? `${row.fit_time_seconds.toFixed(2)}s` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>

      {/* Section 3: E5 SHAP Stability */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div>
          <h2 className="text-[17px] font-bold text-[#111613]">
            E5 — SHAP Explanation Stability (5K Applicant Panel)
          </h2>
          <p className="text-[11.5px] text-[#89938D] mt-0.5">
            Measures how consistently top feature rankings and risk bands survive model retraining (15 retrains × 5,000 applicants) · Source:{" "}
            <span className="font-mono">reports/e5_shap_stability.csv</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7">
            <PlotlyChart data={stabilityPlotData} layout={stabilityLayout} className="w-full h-[270px]" />
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3 justify-center">
            {data.shap_stability.map((s) => {
              const isSmote = s.strategy.toLowerCase().includes("smote");
              return (
                <div
                  key={s.strategy}
                  className={`rounded-2xl border p-4 ${
                    isSmote ? "bg-[#FEF2F2]/60 border-[#FECDCA]" : "bg-[#EAF5EE]/60 border-[#C6DFCD]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[13.5px] font-bold text-[#111613]">{s.strategy}</h3>
                    <span className="text-[10.5px] font-semibold text-[#555E57] tabular-nums">
                      {s.retrains} retrains · N={s.panel_size.toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11.5px] tabular-nums">
                    <div>
                      <span className="text-[#89938D] block text-[10px]">Mean Kendall&apos;s τ</span>
                      <span className="font-extrabold text-[15px] text-[#111613]">{s.mean_kendall_tau.toFixed(4)}</span>
                    </div>
                    <div>
                      <span className="text-[#89938D] block text-[10px]">Top-10 Overlap</span>
                      <span className="font-extrabold text-[15px] text-[#111613]">{(s.top10_overlap * 100).toFixed(2)}%</span>
                    </div>
                    <div>
                      <span className="text-[#89938D] block text-[10px]">Risk-Band Churn</span>
                      <span className={`font-bold ${isSmote ? "text-[#B91C1C]" : "text-[#158444]"}`}>
                        {s.risk_band_change_pct.toFixed(2)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[#89938D] block text-[10px]">Retention (L / M / H)</span>
                      <span className="font-semibold text-[#555E57]">
                        {s.low_band_retention.toFixed(1)}% / {s.med_band_retention.toFixed(1)}% / {s.high_band_retention.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </article>

      {/* Footer / Scope & Artifact Provenance */}
      <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] px-4 py-3 text-[11px] text-[#555E57] space-y-1">
        <p>
          <strong>Experiments Not Listed in Registry CSV:</strong> Baseline model comparison (<strong>E2</strong>) is served separately on{" "}
          <Link href="/model-performance" className="text-[#158444] font-semibold underline underline-offset-2">
            Model Performance
          </Link>
          . No failed, incomplete, or unexecuted runs are fabricated (<strong>E6</strong> disagreement / <strong>E8–E9</strong> extended suites are not
          present in <span className="font-mono">experiment_registry.csv</span>). Note that historical registry values (e.g., E7 row{" "}
          <span className="font-mono">ROC-AUC 0.7915</span> vs. <span className="font-mono">subgroup_analysis.csv 0.7909</span>) are displayed verbatim
          pending Milestone 8 report reconciliation.
        </p>
        <p className="text-[#89938D] font-mono text-[10.5px]">Sources: {data.sources.join(" · ")}</p>
      </div>
    </div>
  );
}
