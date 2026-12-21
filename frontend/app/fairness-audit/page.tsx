"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BookOpen, Info, Loader2, Users } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";
import { ApiError, fetchExperiments, fetchSubgroups } from "@/lib/api";
import type { SubgroupDetailRow, SubgroupsData } from "@/types";

function parseCiBounds(ciStr: string | null | undefined): [number, number] | null {
  if (!ciStr) return null;
  const match = ciStr.match(/\[([0-9.+-]+),\s*([0-9.+-]+)\]/);
  if (!match) return null;
  const low = parseFloat(match[1]);
  const high = parseFloat(match[2]);
  if (!Number.isFinite(low) || !Number.isFinite(high)) return null;
  return [low, high];
}

function fmtDec(val: number | null | undefined, digits = 4): string {
  if (val == null || !Number.isFinite(val)) return "—";
  return val.toFixed(digits);
}

function fmtPct(val: number | null | undefined, digits = 1): string {
  if (val == null || !Number.isFinite(val)) return "—";
  return `${(val * 100).toFixed(digits)}%`;
}

function formatCiOnly(ciStr: string | null | undefined): string | null {
  const b = parseCiBounds(ciStr);
  if (!b) return null;
  return `[${b[0].toFixed(4)}, ${b[1].toFixed(4)}]`;
}

function isEceOutsideCi(row: SubgroupDetailRow): boolean {
  const b = parseCiBounds(row.ece_ci);
  if (!b) return false;
  return row.ece < b[0] || row.ece > b[1];
}

function SubgroupTable({
  rows,
  threshold,
  showSmallSampleNote,
}: {
  rows: SubgroupDetailRow[];
  threshold: number;
  showSmallSampleNote?: boolean;
}) {
  const tLabel = threshold.toFixed(2);
  return (
    <div className="overflow-x-auto rounded-xl border border-[#DCE4DE]">
      <table className="w-full text-left border-collapse text-[12px] min-w-[1160px]">
        <thead>
          <tr className="bg-[#F2F6F3] border-b border-[#DCE4DE] text-[10.5px] font-bold text-[#2F3731] uppercase tracking-wide">
            <th className="py-3 px-4 min-w-[175px]">Subgroup</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">N (Share)</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">Defaults (Rate)</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">ROC-AUC (95% CI)</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">PR-AUC (95% CI)</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">Brier (95% CI)</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">ECE (95% CI)</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">Prec@{tLabel}</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">Recall@{tLabel}</th>
            <th className="py-3 px-3 text-right whitespace-nowrap">Flag@{tLabel}</th>
            <th className="py-3 px-4 text-right whitespace-nowrap">FPR@{tLabel}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF2EE] tabular-nums">
          {rows.map((r) => {
            const isTiny = r.sample_size < 30;
            const eceOut = isEceOutsideCi(r);
            const rocCi = formatCiOnly(r.roc_auc_ci);
            const prCi = formatCiOnly(r.pr_auc_ci);
            const brierCi = formatCiOnly(r.brier_score_ci);
            const eceCi = formatCiOnly(r.ece_ci);

            return (
              <tr key={`${r.dimension}-${r.subgroup_name}`} className={isTiny ? "bg-[#FEFCE8]/70" : "hover:bg-[#FAFBF9]"}>
                <td className="py-2.5 px-3 align-top">
                  <div className="font-bold text-[#111613] flex items-center gap-1.5 flex-wrap">
                    <span>{r.subgroup_name}</span>
                    {isTiny && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] text-[9.5px] font-semibold">
                        N={r.sample_size} · Unreliable
                      </span>
                    )}
                    {showSmallSampleNote && !isTiny && r.population_share < 5 && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F0F9FF] text-[#0369A1] border border-[#BAE6FD] text-[9.5px] font-semibold">
                        Small share ({r.population_share.toFixed(1)}%)
                      </span>
                    )}
                  </div>
                  {isTiny && <p className="text-[10px] text-[#92400E] mt-0.5 max-w-[230px]">{r.audit_note}</p>}
                </td>
                <td className="py-2.5 px-2 text-right align-top">
                  <span className="font-semibold text-[#111613]">{r.sample_size.toLocaleString()}</span>
                  <span className="block text-[10px] text-[#89938D]">{r.population_share.toFixed(2)}%</span>
                </td>
                <td className="py-2.5 px-2 text-right align-top">
                  <span className="font-semibold text-[#111613]">{r.defaults.toLocaleString()}</span>
                  <span className="block text-[10px] text-[#89938D]">{r.default_rate.toFixed(2)}%</span>
                </td>
                <td className="py-2.5 px-2 text-right align-top">
                  <span className="font-bold text-[#111613]">{fmtDec(r.roc_auc)}</span>
                  <span className="block text-[9.5px] text-[#89938D]">{rocCi ?? "Undefined"}</span>
                </td>
                <td className="py-2.5 px-2 text-right align-top">
                  <span className="font-semibold text-[#111613]">{fmtDec(r.pr_auc)}</span>
                  <span className="block text-[9.5px] text-[#89938D]">{prCi ?? "Undefined"}</span>
                </td>
                <td className="py-2.5 px-2 text-right align-top">
                  <span className="text-[#111613]">{fmtDec(r.brier_score, 5)}</span>
                  <span className="block text-[9.5px] text-[#89938D]">{brierCi ?? (isTiny ? "Single obs." : "—")}</span>
                </td>
                <td className="py-2.5 px-2 text-right align-top">
                  <span className="text-[#111613]">
                    {fmtDec(r.ece, 6)}
                    {eceOut && (
                      <span
                        title="Point estimate falls outside percentile bootstrap CI due to finite-sample upward bias of binned ECE under resampling."
                        className="text-[#B45309] font-bold ml-0.5 cursor-help"
                      >
                        *
                      </span>
                    )}
                  </span>
                  <span className="block text-[9.5px] text-[#89938D]">{eceCi ?? (isTiny ? "Single obs." : "—")}</span>
                </td>
                <td className="py-2.5 px-2 text-right align-top text-[#555E57]">
                  {r.precision_at_016 != null ? fmtPct(r.precision_at_016) : "—"}
                </td>
                <td className="py-2.5 px-2 text-right align-top text-[#555E57]">
                  {r.recall_at_016 != null ? fmtPct(r.recall_at_016) : "—"}
                </td>
                <td className="py-2.5 px-2 text-right align-top font-semibold text-[#158444]">
                  {fmtPct(r.flag_rate_at_016)}
                </td>
                <td className="py-2.5 px-3 text-right align-top text-[#555E57]">{fmtPct(r.fpr_at_016)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function FairnessAuditPage() {
  const [data, setData] = useState<SubgroupsData | null>(null);
  const [e7RegistryAuc, setE7RegistryAuc] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchSubgroups(),
      fetchExperiments({ experiment_name: "E7_Subgroup_Performance_Audit", limit: 5 }).catch(() => null),
    ])
      .then(([subRes, expRes]) => {
        if (cancelled) return;
        setData(subRes);
        const e7Row = expRes?.experiments.find((r) => r.experiment_id === "E7_Subgroup_Audit_Validation");
        setE7RegistryAuc(e7Row?.metrics.roc_auc ?? null);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load subgroup audit artifacts.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const overallRow = useMemo(
    () => data?.subgroups.find((r) => r.dimension === "Overall") ?? null,
    [data]
  );
  const genderRows = useMemo(
    () => data?.subgroups.filter((r) => r.dimension === "Gender") ?? [],
    [data]
  );
  const ageRows = useMemo(
    () => data?.subgroups.filter((r) => r.dimension === "Age Band") ?? [],
    [data]
  );

  const measuredCount = useMemo(
    () => (data ? data.subgroups.filter((r) => r.roc_auc != null).length : 0),
    [data]
  );
  const undefinedCount = useMemo(
    () => (data ? data.subgroups.filter((r) => r.roc_auc == null).length : 0),
    [data]
  );

  // Gender Plotly figures (exclude single-class undefined rows from bars, disclosed explicitly)
  const genderPlotRows = useMemo(
    () => genderRows.filter((r) => r.roc_auc != null && r.sample_size >= 2),
    [genderRows]
  );
  const agePlotRows = useMemo(
    () => ageRows.filter((r) => r.roc_auc != null && r.sample_size >= 2),
    [ageRows]
  );

  function buildAucData(rows: SubgroupDetailRow[], color: string): Data[] {
    if (rows.length === 0) return [];
    const bounds = rows.map((r) => parseCiBounds(r.roc_auc_ci));
    const arrPlus = rows.map((r, i) => (bounds[i] && r.roc_auc != null ? Math.max(0, bounds[i]![1] - r.roc_auc) : 0));
    const arrMinus = rows.map((r, i) => (bounds[i] && r.roc_auc != null ? Math.max(0, r.roc_auc - bounds[i]![0]) : 0));

    return [
      {
        type: "bar",
        x: rows.map((r) => r.subgroup_name),
        y: rows.map((r) => r.roc_auc),
        marker: { color, line: { width: 0 } },
        error_y: {
          type: "data",
          symmetric: false,
          array: arrPlus,
          arrayminus: arrMinus,
          color: "#111613",
          thickness: 1.4,
          width: 5,
        },
        customdata: rows.map((r) => [
          r.sample_size.toLocaleString(),
          r.roc_auc_ci ?? "—",
          r.pr_auc != null ? r.pr_auc.toFixed(4) : "—",
        ]),
        hovertemplate: "<b>%{x}</b> (N=%{customdata[0]})<br>ROC-AUC: %{customdata[1]}<br>PR-AUC: %{customdata[2]}<extra></extra>",
        name: "ROC-AUC (95% CI)",
      },
    ];
  }

  function buildRatesData(rows: SubgroupDetailRow[], tLabel: string): Data[] {
    if (rows.length === 0) return [];
    return [
      {
        type: "bar",
        name: "Observed Default Rate (%)",
        x: rows.map((r) => r.subgroup_name),
        y: rows.map((r) => r.default_rate),
        marker: { color: "#0284C7" },
        hovertemplate: "<b>%{x}</b><br>Default Rate: %{y:.2f}%<extra></extra>",
      },
      {
        type: "bar",
        name: `Flag Rate @ τ=${tLabel} (%)`,
        x: rows.map((r) => r.subgroup_name),
        y: rows.map((r) => (r.flag_rate_at_016 != null ? r.flag_rate_at_016 * 100 : null)),
        marker: { color: "#158444" },
        hovertemplate: `<b>%{x}</b><br>Flag Rate @ ${tLabel}: %{y:.2f}%<extra></extra>`,
      },
      {
        type: "bar",
        name: `FPR @ τ=${tLabel} (%)`,
        x: rows.map((r) => r.subgroup_name),
        y: rows.map((r) => (r.fpr_at_016 != null ? r.fpr_at_016 * 100 : null)),
        marker: { color: "#D97706" },
        hovertemplate: `<b>%{x}</b><br>FPR @ ${tLabel}: %{y:.2f}%<extra></extra>`,
      },
    ];
  }

  // Pairwise comparisons (strictly within same validation population and defined rows)
  const genderComparison = useMemo(() => {
    const f = genderRows.find((r) => r.subgroup_name === "Female (F)");
    const m = genderRows.find((r) => r.subgroup_name === "Male (M)");
    if (!f || !m || f.roc_auc == null || m.roc_auc == null) return null;
    return {
      female: f,
      male: m,
      dRoc: m.roc_auc - f.roc_auc,
      dDefault: m.default_rate - f.default_rate,
      dFlag:
        m.flag_rate_at_016 != null && f.flag_rate_at_016 != null
          ? (m.flag_rate_at_016 - f.flag_rate_at_016) * 100
          : null,
      dFpr: m.fpr_at_016 != null && f.fpr_at_016 != null ? (m.fpr_at_016 - f.fpr_at_016) * 100 : null,
      dRecall:
        m.recall_at_016 != null && f.recall_at_016 != null
          ? (m.recall_at_016 - f.recall_at_016) * 100
          : null,
      dEce: m.ece - f.ece,
    };
  }, [genderRows]);

  const ageSpread = useMemo(() => {
    if (agePlotRows.length < 2) return null;
    const rocs = agePlotRows.map((r) => r.roc_auc!);
    const defs = agePlotRows.map((r) => r.default_rate);
    const flags = agePlotRows.map((r) => r.flag_rate_at_016).filter((v): v is number => v != null);
    const recs = agePlotRows.map((r) => r.recall_at_016).filter((v): v is number => v != null);
    return {
      minRoc: Math.min(...rocs),
      maxRoc: Math.max(...rocs),
      minDef: Math.min(...defs),
      maxDef: Math.max(...defs),
      minFlag: flags.length ? Math.min(...flags) * 100 : null,
      maxFlag: flags.length ? Math.max(...flags) * 100 : null,
      minRec: recs.length ? Math.min(...recs) * 100 : null,
      maxRec: recs.length ? Math.max(...recs) * 100 : null,
    };
  }, [agePlotRows]);

  if (loading) {
    return (
      <div className="cl-card p-10 bg-white flex items-center justify-center gap-3 text-sm text-[#555E57]">
        <Loader2 className="w-4 h-4 animate-spin text-[#158444]" />
        <span>Loading subgroup audit artifacts…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
          Subgroup &amp; Fairness Audit
        </h1>
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error || "Subgroup audit artifacts are unavailable from the backend."}
        </div>
      </div>
    );
  }

  const tLabel = data.operating_threshold.toFixed(2);
  const aucLayout: Partial<Layout> = {
    margin: { l: 58, r: 16, t: 18, b: 56 },
    showlegend: true,
    legend: { orientation: "h", y: -0.28, font: { size: 11, color: "#111613" } },
    yaxis: {
      title: { text: "ROC-AUC (95% CI)", font: { size: 12, color: "#2F3731" } },
      range: [0.65, 0.85],
      gridcolor: "#E5EAE6",
      tickfont: { size: 11, color: "#555E57" },
      fixedrange: true,
    },
    xaxis: { tickfont: { size: 11.5, color: "#111613" }, fixedrange: true },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11.5 } },
  };
  const ratesLayout: Partial<Layout> = {
    barmode: "group",
    margin: { l: 56, r: 16, t: 18, b: 64 },
    showlegend: true,
    legend: { orientation: "h", y: -0.3, font: { size: 11, color: "#111613" } },
    yaxis: {
      title: { text: "Percentage (%)", font: { size: 12, color: "#2F3731" } },
      gridcolor: "#E5EAE6",
      tickfont: { size: 11, color: "#555E57" },
      fixedrange: true,
    },
    xaxis: { tickfont: { size: 11.5, color: "#111613" }, fixedrange: true },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11.5 } },
  };

  const hasE7Mismatch =
    e7RegistryAuc != null &&
    overallRow?.roc_auc != null &&
    Math.abs(e7RegistryAuc - overallRow.roc_auc) > 0.0001;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Subgroup &amp; Fairness Audit
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Exploratory performance, calibration, and operating-threshold review across recorded gender and age subgroups.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#158444] text-[11px] font-semibold self-start">
          <Users className="w-3.5 h-3.5" />
          Validation Split · τ = {tLabel}
        </span>
      </div>

      {/* Exploratory Disclaimer Banner */}
      <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-3 text-[11.5px] text-[#854D0E] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p>
            <strong>Exploratory Audit Only (Not Fairness Certification):</strong> {data.fairness_disclaimer} Observed group
            differences do not establish legal compliance, absence of bias, causation, or discrimination.
          </p>
          <p className="text-[#92400E]/90">
            <strong>Evaluation Partition:</strong> {data.evaluation_partition}. Historically accessed test-split subgroup metrics
            are not present in this artifact and are never mixed with validation results.
          </p>
        </div>
      </div>

      {/* E7 Discrepancy Warning (Preserved Verbatim per M5 Audit Condition #2) */}
      {hasE7Mismatch && overallRow && (
        <div className="rounded-xl border border-[#FECDCA] bg-[#FEF2F2] px-4 py-3 text-[11.5px] text-[#991B1B] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              <strong>Unresolved E7 Artifact Discrepancy (Pending Reconciliation in M8):</strong>{" "}
              <span className="font-mono">reports/subgroup_analysis.csv</span> reports Overall Validation ROC-AUC{" "}
              <strong className="tabular-nums">{overallRow.roc_auc?.toFixed(4)}</strong>, whereas{" "}
              <span className="font-mono">reports/experiment_registry.csv</span> (<span className="font-mono">E7_Subgroup_Audit_Validation</span>)
              records <strong className="tabular-nums">{e7RegistryAuc!.toFixed(4)}</strong>. Neither value has been altered; source-level reconciliation is queued for Milestone 8.
            </p>
            <p className="flex flex-wrap gap-3 text-[11px] font-semibold">
              <Link href="/experiments" className="underline underline-offset-2 hover:text-[#7F1D1D]">
                Inspect E7 row in Experiment Registry →
              </Link>
              <Link href="/model-card" className="underline underline-offset-2 hover:text-[#7F1D1D]">
                Compare against Model Card &amp; Evidence Ledger →
              </Link>
            </p>
          </div>
        </div>
      )}

      {/* Section A: Audit Overview KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Validation Population</p>
          <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
            {overallRow ? overallRow.sample_size.toLocaleString() : "—"}
          </p>
          <p className="text-[11px] text-[#555E57] mt-1.5 tabular-nums">
            {overallRow ? `${overallRow.defaults.toLocaleString()} defaults (${overallRow.default_rate.toFixed(2)}%)` : "Unavailable"}
          </p>
        </div>

        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Dimensions Audited</p>
          <p className="text-[18px] font-extrabold text-[#111613] mt-1.5 leading-tight">
            {data.available_dimensions.filter((d) => d !== "Overall").join(" & ")}
          </p>
          <p className="text-[11px] text-[#555E57] mt-1 tabular-nums">
            {data.subgroups.length} total rows ({genderRows.length} Gender · {ageRows.length} Age)
          </p>
        </div>

        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Overall @ τ = {tLabel}</p>
          <p className="text-[24px] font-extrabold text-[#158444] tabular-nums mt-1 leading-none">
            {overallRow ? fmtPct(overallRow.flag_rate_at_016) : "—"}
          </p>
          <p className="text-[11px] text-[#555E57] mt-1.5 tabular-nums">
            Flag rate · FPR {overallRow ? fmtPct(overallRow.fpr_at_016) : "—"}
          </p>
        </div>

        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Metric Availability</p>
          <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
            {measuredCount} / {data.subgroups.length}
          </p>
          <p className="text-[10.5px] text-[#555E57] mt-1.5 leading-snug">
            {undefinedCount > 0 ? (
              <>
                <strong>Unknown / Missing (N=1):</strong> ROC-AUC, PR-AUC, Recall, Flag &amp; FPR undefined (single class).
              </>
            ) : (
              "All subgroup metrics defined."
            )}
          </p>
        </div>
      </div>

      {/* Overall Baseline Reference Row */}
      {overallRow && (
        <article className="cl-card p-5 lg:p-6 bg-white space-y-3 border border-[#DCE4DE]">
          <div className="pb-2 border-b border-[#EEF2EE]">
            <h2 className="text-[16.5px] font-extrabold text-[#0B120E]">
              Overall Population Baseline (Validation Split, N={overallRow.sample_size.toLocaleString()})
            </h2>
            <p className="text-[11.5px] text-[#555E57] mt-0.5">
              Reference baseline from <span className="font-mono">reports/subgroup_analysis.csv</span> using the served Phase 11 OOF calibrator. Scroll table horizontally on narrower viewports.
            </p>
          </div>
          <SubgroupTable rows={[overallRow]} threshold={data.operating_threshold} />
        </article>
      )}

      {/* Section B: Gender Subgroup Analysis */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div>
          <h2 className="text-[17px] font-bold text-[#111613]">
            Gender Subgroup Analysis (CODE_GENDER · Validation Split)
          </h2>
          <p className="text-[11.5px] text-[#89938D] mt-0.5">
            All reported categories retained, including <strong>Unknown / Missing (N=1)</strong>. Charts omit the N=1 single-class group because
            ROC-AUC, PR-AUC, recall, flag rate, and FPR are undefined.
          </p>
        </div>

        {genderRows.length === 0 ? (
          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-6 text-center text-xs text-[#89938D]">
            Gender subgroup metrics are not currently available in the backend artifact.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#DCE4DE] bg-[#FAFBF9]/50 p-3.5">
                <p className="text-[12.5px] font-bold text-[#0B120E] mb-1.5">ROC-AUC with 95% Bootstrap CI (Defined Groups)</p>
                <PlotlyChart data={buildAucData(genderPlotRows, "#158444")} layout={aucLayout} className="w-full h-[270px]" />
              </div>
              <div className="rounded-xl border border-[#DCE4DE] bg-[#FAFBF9]/50 p-3.5">
                <p className="text-[12.5px] font-bold text-[#0B120E] mb-1.5">Default Rate vs. Flag Rate &amp; FPR @ τ={tLabel}</p>
                <PlotlyChart data={buildRatesData(genderPlotRows, tLabel)} layout={ratesLayout} className="w-full h-[270px]" />
              </div>
            </div>
            <SubgroupTable rows={genderRows} threshold={data.operating_threshold} />
          </>
        )}
      </article>

      {/* Section C: Age Band Subgroup Analysis */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div>
          <h2 className="text-[17px] font-bold text-[#111613]">
            Age Band Subgroup Analysis (-DAYS_BIRTH / 365.25 · Validation Split)
          </h2>
          <p className="text-[11.5px] text-[#89938D] mt-0.5">
            Four cohorts derived from <span className="font-mono">DAYS_BIRTH</span> on Validation Split (N=
            {overallRow ? overallRow.sample_size.toLocaleString() : "—"}).
          </p>
        </div>

        {ageRows.length === 0 ? (
          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-6 text-center text-xs text-[#89938D]">
            Age-group fairness metrics are not currently available from the backend artifact.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#DCE4DE] bg-[#FAFBF9]/50 p-3.5">
                <p className="text-[12.5px] font-bold text-[#0B120E] mb-1.5">ROC-AUC with 95% Bootstrap CI (Validation Split)</p>
                <PlotlyChart data={buildAucData(agePlotRows, "#087A43")} layout={aucLayout} className="w-full h-[280px]" />
              </div>
              <div className="rounded-xl border border-[#DCE4DE] bg-[#FAFBF9]/50 p-3.5">
                <p className="text-[12.5px] font-bold text-[#0B120E] mb-1.5">Default Rate vs. Flag Rate &amp; FPR @ τ={tLabel}</p>
                <PlotlyChart data={buildRatesData(agePlotRows, tLabel)} layout={ratesLayout} className="w-full h-[280px]" />
              </div>
            </div>
            <SubgroupTable rows={ageRows} threshold={data.operating_threshold} showSmallSampleNote />
            <p className="text-[10.5px] text-[#92400E] bg-[#FEFCE8] border border-[#FEF08A] rounded-lg px-3 py-2">
              <strong>* ECE Bootstrap Note:</strong> On <strong>Under 25</strong> (N=1,838, 3.98% share), the exact point ECE{" "}
              <span className="font-mono">0.006265</span> falls below the empirical 95% percentile bootstrap lower bound{" "}
              <span className="font-mono">0.00753</span> (CSV summary string rounds the point to <span className="font-mono">0.00627</span>).
              This reflects the known upward finite-sample bias of binned ECE under bootstrap resampling with smaller cohorts, not a display error.
            </p>
          </>
        )}
      </article>

      {/* Section D: Descriptive Subgroup Comparisons (Comparable Defined Groups Only) */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div>
          <h2 className="text-[17px] font-bold text-[#111613]">
            Descriptive Subgroup Comparisons (Same Validation Population)
          </h2>
          <p className="text-[11.5px] text-[#89938D] mt-0.5">
            Computed strictly between defined subgroups sharing the same Validation split (N=
            {overallRow ? overallRow.sample_size.toLocaleString() : "—"}) and Phase 11 OOF calibrator.{" "}
            <strong>Unknown / Missing (N=1)</strong> is excluded from pairwise deltas because discrimination and flag rates are undefined.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {genderComparison && (
            <div className="rounded-2xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-3">
              <h3 className="text-[13.5px] font-bold text-[#111613]">
                Observed Difference: Male (M) minus Female (F)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11.5px] tabular-nums">
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Δ ROC-AUC</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {genderComparison.dRoc >= 0 ? "+" : ""}
                    {genderComparison.dRoc.toFixed(4)}
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Δ Base Default Rate</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {genderComparison.dDefault >= 0 ? "+" : ""}
                    {genderComparison.dDefault.toFixed(2)} pp
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Δ Flag Rate @{tLabel}</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {genderComparison.dFlag != null
                      ? `${genderComparison.dFlag >= 0 ? "+" : ""}${genderComparison.dFlag.toFixed(2)} pp`
                      : "—"}
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Δ FPR @{tLabel}</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {genderComparison.dFpr != null
                      ? `${genderComparison.dFpr >= 0 ? "+" : ""}${genderComparison.dFpr.toFixed(2)} pp`
                      : "—"}
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Δ Recall @{tLabel}</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {genderComparison.dRecall != null
                      ? `${genderComparison.dRecall >= 0 ? "+" : ""}${genderComparison.dRecall.toFixed(2)} pp`
                      : "—"}
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Δ ECE</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {genderComparison.dEce >= 0 ? "+" : ""}
                    {genderComparison.dEce.toFixed(5)}
                  </span>
                </div>
              </div>
              <p className="text-[10.5px] text-[#555E57]">
                Note: Observed base default rates also differ substantially (Male {genderComparison.male.default_rate.toFixed(2)}% vs. Female{" "}
                {genderComparison.female.default_rate.toFixed(2)}%). Metric gaps alone do not prove discrimination or fairness.
              </p>
            </div>
          )}

          {ageSpread && (
            <div className="rounded-2xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-3">
              <h3 className="text-[13.5px] font-bold text-[#111613]">
                Observed Range Across Four Age Bands (Max − Min)
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-[11.5px] tabular-nums">
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">ROC-AUC Spread</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {(ageSpread.maxRoc - ageSpread.minRoc).toFixed(4)}
                  </span>
                  <span className="block text-[10px] text-[#89938D]">
                    {ageSpread.minRoc.toFixed(4)} to {ageSpread.maxRoc.toFixed(4)}
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Base Default Rate Spread</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {(ageSpread.maxDef - ageSpread.minDef).toFixed(2)} pp
                  </span>
                  <span className="block text-[10px] text-[#89938D]">
                    {ageSpread.minDef.toFixed(2)}% to {ageSpread.maxDef.toFixed(2)}%
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Flag Rate @{tLabel} Spread</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {ageSpread.minFlag != null && ageSpread.maxFlag != null
                      ? `${(ageSpread.maxFlag - ageSpread.minFlag).toFixed(2)} pp`
                      : "—"}
                  </span>
                  <span className="block text-[10px] text-[#89938D]">
                    {ageSpread.minFlag != null && ageSpread.maxFlag != null
                      ? `${ageSpread.minFlag.toFixed(1)}% to ${ageSpread.maxFlag.toFixed(1)}%`
                      : "—"}
                  </span>
                </div>
                <div className="bg-white rounded-lg border border-[#E5EAE6] p-2.5">
                  <span className="text-[10px] text-[#89938D] block">Recall @{tLabel} Spread</span>
                  <span className="font-extrabold text-[14px] text-[#111613]">
                    {ageSpread.minRec != null && ageSpread.maxRec != null
                      ? `${(ageSpread.maxRec - ageSpread.minRec).toFixed(2)} pp`
                      : "—"}
                  </span>
                  <span className="block text-[10px] text-[#89938D]">
                    {ageSpread.minRec != null && ageSpread.maxRec != null
                      ? `${ageSpread.minRec.toFixed(1)}% to ${ageSpread.maxRec.toFixed(1)}%`
                      : "—"}
                  </span>
                </div>
              </div>
              <p className="text-[10.5px] text-[#555E57]">
                Note: <strong>Under 25</strong> has the smallest sample size (N=1,838) and widest bootstrap CIs; higher observed default
                rates drive higher flag and recall rates at a fixed global threshold τ={tLabel}.
              </p>
            </div>
          )}
        </div>
      </article>

      {/* Section E: Methodology & Limitations */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#158444]" />
          <h2 className="text-[17px] font-bold text-[#111613]">Methodology &amp; Limitations</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-[11.5px] text-[#555E57] leading-relaxed">
          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-1">
            <h3 className="font-bold text-[#111613] text-[12.5px]">Dataset &amp; Split</h3>
            <p>
              Home Credit Default Risk validation split (<span className="font-mono">val_indices.parquet</span>, N=46,127, 3,724 defaults),
              scored with the served Phase 11 5-fold OOF isotonic calibrator (<span className="font-mono">phase11_independent_calibrator.joblib</span>)
              at operating threshold τ={tLabel}.
            </p>
          </div>

          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-1">
            <h3 className="font-bold text-[#111613] text-[12.5px]">Subgroup Definitions</h3>
            <p>
              Extracted prior to categorical encoding in <span className="font-mono">src/evaluation/subgroup.py</span>: Gender from{" "}
              <span className="font-mono">CODE_GENDER</span> (<span className="font-mono">F</span>, <span className="font-mono">M</span>,{" "}
              <span className="font-mono">XNA/None/null</span>); Age Band from <span className="font-mono">-DAYS_BIRTH / 365.25</span>.
            </p>
          </div>

          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-1">
            <h3 className="font-bold text-[#111613] text-[12.5px]">Confidence Interval Method</h3>
            <p>
              Paired percentile bootstrap (<span className="font-mono">B = 1,000</span> resamples with replacement,{" "}
              <span className="font-mono">seed = 42</span>, <span className="font-mono">α = 0.05</span>, unclamped 2.5th–97.5th percentiles).
              Single-class resamples are skipped; minimum 10 valid resamples required.
            </p>
          </div>

          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-1">
            <h3 className="font-bold text-[#111613] text-[12.5px]">Small-Group Limitations</h3>
            <p>
              <strong>Unknown / Missing (N=1, 0 defaults)</strong> has only one class, making ROC-AUC, PR-AUC, recall, flag rate, and FPR
              undefined — it is statistically unusable for inference. <strong>Under 25</strong> (3.98% share) carries the widest uncertainty bounds.
            </p>
          </div>

          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-1">
            <h3 className="font-bold text-[#111613] text-[12.5px]">Sensitive-Feature Use</h3>
            <p>
              Both <span className="font-mono">CODE_GENDER</span> and <span className="font-mono">DAYS_BIRTH</span> are active inputs in the
              frozen 256-feature XGBoost model. No fairness-mitigation post-processing, threshold equalization, or demographic blinding was applied.
            </p>
          </div>

          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 space-y-1">
            <h3 className="font-bold text-[#111613] text-[12.5px]">External Validity &amp; Fairness Limits</h3>
            <p>
              When base default rates differ across cohorts, calibration, equal FPR, and equal recall cannot all be satisfied simultaneously.
              Moreover, this historical benchmark dataset does not represent contemporary lending populations, geographies, or regulatory regimes.
            </p>
          </div>
        </div>

        <p className="text-[10.5px] text-[#89938D] font-mono pt-2 border-t border-[#F2F4F2]">
          Sources: {data.sources.join(" · ")}
          {hasE7Mismatch ? " · reports/experiment_registry.csv (E7 discrepancy check)" : ""}
        </p>
      </article>
    </div>
  );
}
