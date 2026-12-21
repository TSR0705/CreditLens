"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2, Scale, SlidersHorizontal } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";
import { ApiError, fetchDecisionCurves } from "@/lib/api";
import type { DecisionCurvesData, DecisionThresholdRow, RiskBandSummary } from "@/types";

const BAND_BOUNDARIES: Record<string, string> = {
  LOW: "[0.00, 0.09)",
  MEDIUM: "[0.09, 0.25)",
  HIGH: "[0.25, 1.00]",
};

function isStrictlyMonotonic(bands: RiskBandSummary[]): boolean {
  const order = ["LOW", "MEDIUM", "HIGH"];
  const ordered = order
    .map((name) => bands.find((b) => b.band.toUpperCase() === name))
    .filter((b): b is RiskBandSummary => Boolean(b));
  if (ordered.length !== 3) return false;
  return ordered[0].default_rate < ordered[1].default_rate && ordered[1].default_rate < ordered[2].default_rate;
}

function RiskBandTable({ title, subtitle, bands }: { title: string; subtitle: string; bands: RiskBandSummary[] }) {
  const monotonic = isStrictlyMonotonic(bands);
  const totalN = bands.reduce((s, b) => s + b.n, 0);
  const maxRate = Math.max(...bands.map((b) => b.default_rate), 0.1);

  return (
    <div className="rounded-2xl border border-[#EEF2EE] bg-[#FAFBF9] p-4 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h3 className="text-[14px] font-bold text-[#111613]">{title}</h3>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
              monotonic ? "bg-[#E0F9E6] text-[#158444]" : "bg-[#FEF3C7] text-[#92400E]"
            }`}
          >
            {monotonic ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
            {monotonic ? "Strictly Monotonic Verified" : "Monotonicity Not Verified"}
          </span>
        </div>
        <p className="text-[11px] text-[#89938D] mb-3">{subtitle} · Total N={totalN.toLocaleString()}</p>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#E5EAE6] text-[10.5px] font-semibold text-[#555E57]">
                <th className="py-2 pr-2">Tier (Score Range)</th>
                <th className="py-2 px-2 text-right">Applicants</th>
                <th className="py-2 px-2 text-right">Share</th>
                <th className="py-2 px-2 text-right">Defaults</th>
                <th className="py-2 px-2 text-right">Observed Rate</th>
                <th className="py-2 pl-2 text-right">Mean Pred.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EE]">
              {bands.map((b) => {
                const isHigh = b.band === "HIGH";
                const isMed = b.band === "MEDIUM";
                const barColor = isHigh ? "#DC2626" : isMed ? "#D97706" : "#158444";
                return (
                  <tr key={b.band}>
                    <td className="py-2.5 pr-2">
                      <span className="font-bold text-[#111613]">{b.band}</span>{" "}
                      <span className="text-[10.5px] text-[#89938D] font-mono">
                        {BAND_BOUNDARIES[b.band] ?? ""}
                      </span>
                      <div className="h-1.5 w-24 rounded-full bg-[#E5EAE6] mt-1 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, (b.default_rate / maxRate) * 100)}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{b.n.toLocaleString()}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-[#555E57]">{(b.share * 100).toFixed(1)}%</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{b.defaults.toLocaleString()}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-bold text-[#111613]">
                      {(b.default_rate * 100).toFixed(2)}%
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums text-[#555E57]">
                      {(b.mean_pred * 100).toFixed(2)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function DecisionAnalysisPage() {
  const [data, setData] = useState<DecisionCurvesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRatio, setSelectedRatio] = useState<string>("5:1");
  const [selectedThreshold, setSelectedThreshold] = useState<number>(0.16);

  useEffect(() => {
    let cancelled = false;
    fetchDecisionCurves()
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
        const opt5 = res.optimal_by_ratio?.["5:1"];
        if (opt5) setSelectedThreshold(opt5.threshold);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load decision curve artifacts.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ratioRows: DecisionThresholdRow[] = useMemo(() => {
    if (!data) return [];
    return data.threshold_rows
      .filter((r) => r.cost_ratio === selectedRatio)
      .slice()
      .sort((a, b) => a.threshold - b.threshold);
  }, [data, selectedRatio]);

  const optimalRow = data?.optimal_by_ratio?.[selectedRatio] ?? null;

  // Snap to the exact precomputed backend row (never interpolate unsupported counts)
  const activeRow: DecisionThresholdRow | null = useMemo(() => {
    if (ratioRows.length === 0) return null;
    return ratioRows.reduce((best, r) =>
      Math.abs(r.threshold - selectedThreshold) < Math.abs(best.threshold - selectedThreshold) ? r : best
    );
  }, [ratioRows, selectedThreshold]);

  const totalN = activeRow ? activeRow.tp + activeRow.fp + activeRow.tn + activeRow.fn : 0;
  const tauDiff = activeRow && optimalRow ? activeRow.threshold - optimalRow.threshold : 0;
  const costDiff =
    activeRow && optimalRow ? activeRow.cost_per_applicant - optimalRow.cost_per_applicant : 0;

  // Cost Curve Plotly figure
  const costPlotData: Data[] = useMemo(() => {
    if (ratioRows.length === 0 || !activeRow || !optimalRow) return [];
    return [
      {
        type: "scatter",
        mode: "lines",
        x: ratioRows.map((r) => r.threshold),
        y: ratioRows.map((r) => r.cost_per_applicant),
        line: { color: "#158444", width: 2.4 },
        fill: "tozeroy",
        fillcolor: "rgba(21, 132, 68, 0.08)",
        name: `Cost/applicant (${selectedRatio})`,
        hovertemplate: "τ = %{x:.2f}<br>Cost/applicant: %{y:.4f}<extra></extra>",
      },
      {
        type: "scatter",
        mode: "markers",
        x: [optimalRow.threshold],
        y: [optimalRow.cost_per_applicant],
        marker: { color: "#087A43", size: 11, symbol: "star", line: { color: "#fff", width: 1 } },
        name: `Optimal τ* = ${optimalRow.threshold.toFixed(2)}`,
        hovertemplate: `Optimal τ* = ${optimalRow.threshold.toFixed(2)}<br>Min cost/app: ${optimalRow.cost_per_applicant.toFixed(4)}<extra></extra>`,
      },
      {
        type: "scatter",
        mode: "markers",
        x: [activeRow.threshold],
        y: [activeRow.cost_per_applicant],
        marker: { color: "#DC2626", size: 9, line: { color: "#fff", width: 1.5 } },
        name: `Selected τ = ${activeRow.threshold.toFixed(2)}`,
        hovertemplate: `Selected τ = ${activeRow.threshold.toFixed(2)}<br>Cost/app: ${activeRow.cost_per_applicant.toFixed(4)}<extra></extra>`,
      },
    ];
  }, [ratioRows, activeRow, optimalRow, selectedRatio]);

  const costLayout: Partial<Layout> = {
    margin: { l: 54, r: 16, t: 18, b: 70 },
    legend: { orientation: "h", y: -0.34, font: { size: 10, color: "#111613" } },
    xaxis: {
      title: { text: "Operating Threshold (τ)", font: { size: 11, color: "#2F3731" }, standoff: 8 },
      range: [0, 1],
      gridcolor: "#EEF1EE",
      tickfont: { size: 10, color: "#555E57" },
      fixedrange: true,
    },
    yaxis: {
      title: { text: "Expected Cost / Applicant", font: { size: 10.5, color: "#555E57" } },
      gridcolor: "#EEF1EE",
      tickfont: { size: 9.5, color: "#89938D" },
      fixedrange: true,
    },
    shapes: activeRow
      ? [
          {
            type: "line",
            x0: activeRow.threshold,
            x1: activeRow.threshold,
            y0: 0,
            y1: 1,
            yref: "paper",
            line: { color: "#DC2626", width: 1.2, dash: "dot" },
          },
        ]
      : [],
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11 } },
  };

  // Precision / Recall / F1 Tradeoff Plotly figure
  const tradeoffData: Data[] = useMemo(() => {
    if (ratioRows.length === 0) return [];
    const xs = ratioRows.map((r) => r.threshold);
    return [
      {
        type: "scatter",
        mode: "lines",
        x: xs,
        y: ratioRows.map((r) => r.precision),
        line: { color: "#0284C7", width: 2.2 },
        name: "Precision",
        hovertemplate: "τ = %{x:.2f}<br>Precision: %{y:.3f}<extra></extra>",
      },
      {
        type: "scatter",
        mode: "lines",
        x: xs,
        y: ratioRows.map((r) => r.recall),
        line: { color: "#158444", width: 2.2 },
        name: "Recall",
        hovertemplate: "τ = %{x:.2f}<br>Recall: %{y:.3f}<extra></extra>",
      },
      {
        type: "scatter",
        mode: "lines",
        x: xs,
        y: ratioRows.map((r) => r.f1),
        line: { color: "#D97706", width: 2.2 },
        name: "F1 Score",
        hovertemplate: "τ = %{x:.2f}<br>F1: %{y:.3f}<extra></extra>",
      },
    ];
  }, [ratioRows]);

  const tradeoffLayout: Partial<Layout> = {
    margin: { l: 50, r: 16, t: 18, b: 70 },
    legend: { orientation: "h", y: -0.34, font: { size: 10, color: "#111613" } },
    xaxis: {
      title: { text: "Operating Threshold (τ)", font: { size: 11, color: "#2F3731" }, standoff: 8 },
      range: [0, 1],
      gridcolor: "#EEF1EE",
      tickfont: { size: 10, color: "#555E57" },
      fixedrange: true,
    },
    yaxis: {
      title: { text: "Metric Value", font: { size: 10.5, color: "#555E57" } },
      range: [0, 1.02],
      gridcolor: "#EEF1EE",
      tickfont: { size: 9.5, color: "#89938D" },
      fixedrange: true,
    },
    shapes: activeRow
      ? [
          {
            type: "line",
            x0: activeRow.threshold,
            x1: activeRow.threshold,
            y0: 0,
            y1: 1,
            yref: "paper",
            line: { color: "#DC2626", width: 1.2, dash: "dot" },
          },
        ]
      : [],
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11 } },
  };

  if (loading) {
    return (
      <div className="cl-card p-10 bg-white flex items-center justify-center gap-3 text-sm text-[#555E57]">
        <Loader2 className="w-4 h-4 animate-spin text-[#158444]" />
        <span>Loading precomputed decision and cost curves…</span>
      </div>
    );
  }

  if (error || !data || !activeRow || !optimalRow) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
          Decision &amp; Cost Intelligence
        </h1>
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error || "Decision curve artifacts are unavailable from the backend."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Decision &amp; Cost Intelligence
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Explore how operating thresholds shift default recall, false positives, and assumed misclassification cost.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#158444] text-[11px] font-semibold self-start whitespace-nowrap shrink-0">
          <Scale className="w-3.5 h-3.5" />
          99 Precomputed Thresholds (0.01–0.99)
        </span>
      </div>

      {/* Disclosure Banner */}
      <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-3 text-[11.5px] text-[#854D0E] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-0.5 leading-relaxed">
          <p>
            <strong>Assumed Scenarios (Not Real Lending Costs):</strong> {data.cost_assumption_disclosure}{" "}
            This tool is for academic research decision-support only and does not make actual lending decisions.
          </p>
          <p className="text-[#92400E]/90">
            <strong>Convention:</strong> Positive class = {data.positive_class}. {data.threshold_convention}{" "}
            <strong>Partition:</strong> {data.evaluation_partition}
          </p>
        </div>
      </div>

      {/* Section C: Cost-Sensitive Scenario Selector Cards (5:1, 10:1, 20:1) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.available_cost_ratios.map((ratio) => {
          const opt = data.optimal_by_ratio[ratio];
          const active = ratio === selectedRatio;
          return (
            <button
              key={ratio}
              type="button"
              onClick={() => {
                setSelectedRatio(ratio);
                if (opt) setSelectedThreshold(opt.threshold);
              }}
              className={`text-left cl-card p-4.5 transition-all border cursor-pointer ${
                active
                  ? "bg-[#EAF5EE] border-[#158444] ring-1 ring-[#158444]/30"
                  : "bg-white border-[#E8EDE9] hover:border-[#C6DFCD]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#158444]">
                  FN : FP Cost Ratio {ratio}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#D5DDD7] text-[#111613] tabular-nums whitespace-nowrap shrink-0">
                  τ* = {opt.threshold.toFixed(2)}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[22px] font-extrabold text-[#111613] tabular-nums leading-none">
                  {opt.cost_per_applicant.toFixed(4)}
                </span>
                <span className="text-[11px] text-[#555E57]">min cost / applicant</span>
              </div>
              <p className="text-[11px] text-[#555E57] mt-1.5 tabular-nums">
                Recall {(opt.recall * 100).toFixed(1)}% · Precision {(opt.precision * 100).toFixed(1)}% · Flag rate {(opt.rejection_rate * 100).toFixed(1)}%
              </p>
            </button>
          );
        })}
      </div>

      {/* Section A + B: Threshold Slider Explorer & Dynamic Confusion Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Section A: Slider & Metrics */}
        <article className="cl-card p-5 lg:p-6 bg-white lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="w-5 h-5 text-[#158444]" />
                <div>
                  <h2 className="text-[16.5px] font-bold text-[#111613]">
                    Decision Threshold Explorer
                  </h2>
                  <p className="text-[11.5px] text-[#89938D]">
                    Validation Split (N={totalN.toLocaleString()}) · Precomputed E4 records (XGBoost Phase 8 finalist)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedThreshold(optimalRow.threshold)}
                className="px-3 py-1 rounded-full bg-[#EAF5EE] hover:bg-[#D5EEDE] text-[#158444] text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Jump to Optimal τ* ({optimalRow.threshold.toFixed(2)})
              </button>
            </div>

            {/* Slider */}
            <div className="rounded-xl bg-[#F8FAF8] border border-[#EEF2EE] p-4 mb-4">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="threshold-slider" className="text-xs font-semibold text-[#111613]">
                  Selected Threshold (τ)
                </label>
                <span className="text-[20px] font-extrabold text-[#158444] tabular-nums">
                  {activeRow.threshold.toFixed(2)}
                </span>
              </div>
              <input
                id="threshold-slider"
                type="range"
                min={0.01}
                max={0.99}
                step={0.01}
                value={activeRow.threshold}
                onChange={(e) => setSelectedThreshold(parseFloat(e.target.value))}
                className="w-full accent-[#158444] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[#89938D] mt-1 tabular-nums">
                <span>0.01 (Strict: flag almost all)</span>
                <span>0.50 (Default cutoff)</span>
                <span>0.99 (Lenient: approve almost all)</span>
              </div>
              <p className="text-[11px] text-[#555E57] mt-2.5">
                Difference vs optimal <strong className="tabular-nums">τ* = {optimalRow.threshold.toFixed(2)}</strong> ({selectedRatio}):{" "}
                <strong className="tabular-nums">{tauDiff >= 0 ? "+" : ""}{tauDiff.toFixed(2)}</strong> threshold ·{" "}
                <strong className={`tabular-nums ${costDiff > 0.0001 ? "text-[#DC2626]" : "text-[#158444]"}`}>
                  {costDiff > 0.0001 ? `+${costDiff.toFixed(4)} extra cost/applicant` : "At minimum cost"}
                </strong>
              </p>
            </div>

            {/* Metric Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Precision", value: `${(activeRow.precision * 100).toFixed(1)}%`, tip: "TP / (TP + FP)" },
                { label: "Recall (Defaults)", value: `${(activeRow.recall * 100).toFixed(1)}%`, tip: "TP / (TP + FN)" },
                { label: "F1 Score", value: activeRow.f1.toFixed(4), tip: "Harmonic mean of P & R" },
                { label: "Specificity", value: `${(activeRow.specificity * 100).toFixed(1)}%`, tip: "TN / (TN + FP)" },
                { label: "Cost / Applicant", value: activeRow.cost_per_applicant.toFixed(4), tip: `Relative (${selectedRatio})` },
                { label: "Total Rel. Cost", value: activeRow.total_cost.toLocaleString(), tip: `${activeRow.c_fn}×FN + ${activeRow.c_fp}×FP` },
                { label: "Approval Rate", value: `${(activeRow.approval_rate * 100).toFixed(1)}%`, tip: "Predicted p < τ" },
                { label: "Flag / Reject Rate", value: `${(activeRow.rejection_rate * 100).toFixed(1)}%`, tip: "Predicted p ≥ τ" },
              ].map((m) => (
                <div key={m.label} title={m.tip} className="rounded-xl border border-[#EEF2EE] bg-white p-3 flex flex-col justify-between">
                  <p className="text-[10.5px] font-medium text-[#89938D] min-h-[28px] leading-snug">{m.label}</p>
                  <p className="text-[16px] font-extrabold text-[#111613] tabular-nums mt-0.5">{m.value}</p>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Section B: Dynamic Confusion Matrix */}
        <article className="cl-card p-5 lg:p-6 bg-white lg:col-span-5 flex flex-col justify-between">
          <div>
            <h2 className="text-[16.5px] font-bold text-[#111613]">
              Dynamic Confusion Matrix
            </h2>
            <p className="text-[11.5px] text-[#89938D] mt-0.5 mb-4">
              Exact counts from <span className="font-mono">decision_threshold_analysis.csv</span> at τ ={" "}
              <strong className="text-[#111613] tabular-nums">{activeRow.threshold.toFixed(2)}</strong>.
            </p>

            <div className="grid grid-cols-2 gap-3">
              {/* TN */}
              <div className="rounded-2xl border border-[#C6F2D2] bg-[#EAF5EE] p-4">
                <p className="text-[10.5px] font-bold text-[#087A43] uppercase tracking-wide">True Negative (TN)</p>
                <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1">
                  {activeRow.tn.toLocaleString()}
                </p>
                <p className="text-[10.5px] text-[#555E57] mt-1">
                  Non-default approved ({((activeRow.tn / totalN) * 100).toFixed(1)}%) · Cost 0
                </p>
              </div>

              {/* FP */}
              <div className="rounded-2xl border border-[#FDE68A] bg-[#FEFCE8] p-4">
                <p className="text-[10.5px] font-bold text-[#92400E] uppercase tracking-wide">False Positive (FP)</p>
                <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1">
                  {activeRow.fp.toLocaleString()}
                </p>
                <p className="text-[10.5px] text-[#555E57] mt-1">
                  Good applicant flagged ({((activeRow.fp / totalN) * 100).toFixed(1)}%) · Cost {activeRow.c_fp}×
                </p>
              </div>

              {/* FN */}
              <div className="rounded-2xl border border-[#FECDCA] bg-[#FEF2F2] p-4">
                <p className="text-[10.5px] font-bold text-[#B91C1C] uppercase tracking-wide">False Negative (FN)</p>
                <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1">
                  {activeRow.fn.toLocaleString()}
                </p>
                <p className="text-[10.5px] text-[#555E57] mt-1">
                  Default missed ({((activeRow.fn / totalN) * 100).toFixed(1)}%) · Cost {activeRow.c_fn}×
                </p>
              </div>

              {/* TP */}
              <div className="rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-4">
                <p className="text-[10.5px] font-bold text-[#0369A1] uppercase tracking-wide">True Positive (TP)</p>
                <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1">
                  {activeRow.tp.toLocaleString()}
                </p>
                <p className="text-[10.5px] text-[#555E57] mt-1">
                  Default caught ({((activeRow.tp / totalN) * 100).toFixed(1)}%) · Cost 0
                </p>
              </div>
            </div>
          </div>

          <p className="text-[10.5px] text-[#89938D] mt-4 pt-3 border-t border-[#F2F4F2]">
            Cost formula: <span className="font-mono">({activeRow.c_fn} × FN + {activeRow.c_fp} × FP) / {totalN.toLocaleString()}</span>. Counts are read directly from precomputed rows — zero interpolation.
          </p>
        </article>
      </div>

      {/* Section D: Threshold Comparison Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <article className="cl-card p-5 lg:p-6 bg-white">
          <h2 className="text-[16px] font-bold text-[#111613]">
            Cost per Applicant Curve ({selectedRatio})
          </h2>
          <p className="text-[11px] text-[#89938D] mt-0.5 mb-2">
            Validation split · Star marks minimum cost τ* = {optimalRow.threshold.toFixed(2)}; red dot marks selected τ = {activeRow.threshold.toFixed(2)}.
          </p>
          <PlotlyChart data={costPlotData} layout={costLayout} className="w-full h-[270px]" />
        </article>

        <article className="cl-card p-5 lg:p-6 bg-white">
          <h2 className="text-[16px] font-bold text-[#111613]">
            Precision, Recall &amp; F1 Across Thresholds
          </h2>
          <p className="text-[11px] text-[#89938D] mt-0.5 mb-2">
            Validation split (N={totalN.toLocaleString()}) · Shows the classic trade-off between catching defaults and limiting false alarms.
          </p>
          <PlotlyChart data={tradeoffData} layout={tradeoffLayout} className="w-full h-[270px]" />
        </article>
      </div>

      {/* Section E: Risk Band Analysis (Validation vs Test — Kept Strictly Separate) */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div>
          <h2 className="text-[17px] font-bold text-[#111613]">
            Risk Band Analysis (Served Phase 11 OOF Calibrator)
          </h2>
          <p className="text-[11.5px] text-[#89938D] mt-0.5">
            Boundaries: <strong>LOW</strong> [0.00, 0.09) · <strong>MEDIUM</strong> [0.09, 0.25) · <strong>HIGH</strong> [0.25, 1.00]. Source: <span className="font-mono">frozen_model_rescoring.json</span>. Validation and test are shown separately.
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <RiskBandTable
            title="Validation Split"
            subtitle="Phase 11 OOF calibrator"
            bands={data.risk_bands_validation}
          />
          <RiskBandTable
            title="Test Split (Historical Access)"
            subtitle="Phase 11 OOF calibrator"
            bands={data.risk_bands_test}
          />
        </div>
      </article>
    </div>
  );
}
