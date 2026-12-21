"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, Info, Loader2 } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";
import { ApiError, fetchCalibrationBins } from "@/lib/api";
import type { CalibrationBinsData } from "@/types";

const MODEL_OPTIONS = [
  { key: "tuned_xgb_iso_oof", label: "Tuned XGBoost + Phase 11 OOF Isotonic (Served)" },
  { key: "tuned_xgb_iso_val_fit", label: "Tuned XGBoost + Phase 8 Val-Fit Isotonic (Legacy)" },
  { key: "tuned_xgb", label: "Tuned XGBoost (Uncalibrated)" },
  { key: "xgb_baseline", label: "XGBoost Baseline (Phase 7)" },
  { key: "lgbm_baseline", label: "LightGBM Baseline (Phase 7)" },
  { key: "lr_baseline", label: "Logistic Regression Baseline (Phase 7)" },
];

export default function CalibrationExplorerPage() {
  const [partition, setPartition] = useState<"val" | "test">("val");
  const [modelKey, setModelKey] = useState<string>("tuned_xgb_iso_oof");
  const [data, setData] = useState<CalibrationBinsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCalibrationBins(partition, modelKey)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load calibration bin artifacts.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [partition, modelKey]);

  const reliabilityData: Data[] = useMemo(() => {
    if (!data || data.bins.length === 0) return [];
    const maxCoord = Math.min(
      1,
      Math.max(
        0.55,
        ...data.bins.map((b) => Math.max(b.mean_predicted, b.observed_rate))
      ) + 0.04
    );
    return [
      {
        type: "scatter",
        mode: "lines",
        x: [0, maxCoord],
        y: [0, maxCoord],
        line: { color: "#94A3B8", width: 1.5, dash: "dash" },
        name: "Perfect Calibration (y = x)",
        hoverinfo: "skip",
      },
      {
        type: "scatter",
        mode: "lines+markers",
        x: data.bins.map((b) => b.mean_predicted),
        y: data.bins.map((b) => b.observed_rate),
        line: { color: "#158444", width: 2.4 },
        marker: { color: "#158444", size: 8, line: { color: "#fff", width: 1.5 } },
        customdata: data.bins.map((b) => [b.bin_index, b.count.toLocaleString(), (b.abs_gap * 100).toFixed(2)]),
        name: "Observed Default Rate",
        hovertemplate:
          "Bin %{customdata[0]} (N=%{customdata[1]})<br>Mean Pred: %{x:.4f}<br>Observed: %{y:.4f}<br>|Gap|: %{customdata[2]} pp<extra></extra>",
      },
    ];
  }, [data]);

  const reliabilityLayout: Partial<Layout> = useMemo(() => {
    const maxCoord = data && data.bins.length > 0
      ? Math.min(1.06, Math.max(0.55, ...data.bins.map((b) => Math.max(b.mean_predicted, b.observed_rate))) + 0.06)
      : 0.65;
    return {
      margin: { l: 56, r: 18, t: 20, b: 64 },
      legend: { orientation: "h", y: -0.32, font: { size: 10.5, color: "#111613" } },
      xaxis: {
        title: { text: "Mean Predicted Default Probability", font: { size: 11, color: "#2F3731" }, standoff: 10 },
        range: [0, maxCoord],
        gridcolor: "#EEF1EE",
        tickfont: { size: 10, color: "#555E57" },
        fixedrange: true,
      },
      yaxis: {
        title: { text: "Observed Default Rate", font: { size: 11, color: "#2F3731" } },
        range: [0, maxCoord],
        gridcolor: "#EEF1EE",
        tickfont: { size: 10, color: "#555E57" },
        fixedrange: true,
      },
      hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11 } },
    };
  }, [data]);

  const countPlotData: Data[] = useMemo(() => {
    if (!data || data.bins.length === 0) return [];
    return [
      {
        type: "bar",
        x: data.bins.map((b) => `Bin ${b.bin_index}`),
        y: data.bins.map((b) => b.count),
        marker: { color: "#087A43" },
        customdata: data.bins.map((b) => [b.mean_predicted.toFixed(4), b.observed_rate.toFixed(4)]),
        hovertemplate: "<b>%{x}</b><br>Applicants: %{y:,}<br>Mean Pred: %{customdata[0]} · Obs: %{customdata[1]}<extra></extra>",
        name: "Bin Sample Count",
      },
    ];
  }, [data]);

  const countLayout: Partial<Layout> = {
    margin: { l: 56, r: 18, t: 20, b: 56 },
    yaxis: {
      title: { text: "Applicants per Bin (N)", font: { size: 11, color: "#2F3731" } },
      gridcolor: "#EEF1EE",
      tickfont: { size: 10, color: "#555E57" },
      fixedrange: true,
    },
    xaxis: { tickfont: { size: 10.5, color: "#111613" }, fixedrange: true },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#fff", size: 11 } },
    showlegend: false,
  };

  const sumBinCounts = data?.bins.reduce((s, b) => s + b.count, 0) ?? 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Calibration Explorer
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Inspect empirical reliability diagrams, bin sample counts, calibration gaps, and split-specific proper scoring rules.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold self-start ${
            partition === "test" ? "bg-[#FEF2F2] text-[#B91C1C]" : "bg-[#EAF5EE] text-[#158444]"
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          {partition === "test" ? "Test Split (Historical Access)" : "Validation Split"}
        </span>
      </div>

      {/* Low-ECE Caution Banner */}
      <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-3 text-[11.5px] text-[#854D0E] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>ECE Alone Does Not Prove Good Calibration:</strong> Expected Calibration Error (ECE) depends heavily on bin widths, sample
          counts, and class imbalance (~8.1% default rate). A low global ECE can still mask miscalibration in sparse high-risk tail bins or
          specific demographic subgroups. Always inspect individual bin counts, observed rates, and Brier/Log Loss together.
        </p>
      </div>

      {/* Controls */}
      <div className="cl-card p-4 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] font-semibold text-[#555E57]">Evaluation Split:</span>
          <div className="inline-flex rounded-lg border border-[#D5DDD7] bg-[#F8FAF8] p-0.5">
            {(
              [
                { id: "val", label: "Validation Split" },
                { id: "test", label: "Test Split (Historical)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setPartition(opt.id);
                }}
                className={`px-3 py-1.5 rounded-md text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  partition === opt.id ? "bg-[#158444] text-white" : "text-[#555E57] hover:text-[#111613]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="cal-model-select" className="text-[11.5px] font-semibold text-[#555E57] shrink-0">
            Calibration Variant:
          </label>
          <select
            id="cal-model-select"
            value={modelKey}
            onChange={(e) => {
              setLoading(true);
              setModelKey(e.target.value);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[12px] text-[#111613] max-w-[340px]"
          >
            {MODEL_OPTIONS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {partition === "val" && modelKey === "tuned_xgb_iso_val_fit" && (
        <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-2.5 text-[11.5px] text-[#854D0E] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>In-Sample Calibration Warning:</strong> The Phase 8 val-fit isotonic calibrator was fitted <em>on</em> this validation split — its near-zero ECE (~0.0000) is an in-sample artifact and must not be treated as out-of-sample calibration performance.
          </span>
        </div>
      )}
      {partition === "test" && modelKey === "tuned_xgb_iso_val_fit" && (
        <div className="rounded-xl border border-[#FECDCA] bg-[#FEF2F2] px-4 py-2.5 text-[11.5px] text-[#991B1B] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Historical Access &amp; Tie-Handling Note:</strong> The Phase 8 val-fit calibrator was fitted on the validation split and
            evaluated on the historically accessed test split (note: re-scored vs. CSV tie-handling differs slightly on PR-AUC/ECE).
          </span>
        </div>
      )}

      {loading ? (
        <div className="cl-card p-10 bg-white flex items-center justify-center gap-3 text-sm text-[#555E57]">
          <Loader2 className="w-4 h-4 animate-spin text-[#158444]" />
          <span>Loading empirical calibration bins…</span>
        </div>
      ) : error || !data ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error || "Calibration bin data unavailable."}
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="cl-card p-4 bg-white">
              <p className="text-[11px] font-medium text-[#89938D]">Sample Count (Sum of Bins)</p>
              <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
                {sumBinCounts.toLocaleString()}
              </p>
              <p className="text-[10.5px] text-[#555E57] mt-1.5">
                {data.bins.length} empirical bins ({data.partition === "test" ? "Test Hist." : "Val"})
              </p>
            </div>
            <div className="cl-card p-4 bg-white">
              <p className="text-[11px] font-medium text-[#89938D]">ECE (Global)</p>
              <p className="text-[24px] font-extrabold text-[#158444] tabular-nums mt-1 leading-none">
                {data.ece != null ? data.ece.toFixed(4) : "—"}
              </p>
              <p className="text-[10.5px] text-[#555E57] mt-1.5">Bin-dependent summary only</p>
            </div>
            <div className="cl-card p-4 bg-white">
              <p className="text-[11px] font-medium text-[#89938D]">Brier Score</p>
              <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
                {data.brier_score != null ? data.brier_score.toFixed(5) : "—"}
              </p>
              <p className="text-[10.5px] text-[#555E57] mt-1.5">Proper scoring rule (lower better)</p>
            </div>
            <div className="cl-card p-4 bg-white">
              <p className="text-[11px] font-medium text-[#89938D]">Log Loss</p>
              <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
                {data.log_loss != null ? data.log_loss.toFixed(5) : "—"}
              </p>
              <p className="text-[10.5px] text-[#555E57] mt-1.5">Penalizes overconfident tails</p>
            </div>
          </div>

          {/* Method Metadata Strip */}
          <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] px-4 py-2.5 text-[11.5px] text-[#555E57]">
            <strong className="text-[#111613]">{data.model_label}</strong> · Artifact:{" "}
            <span className="font-mono text-[10.5px]">{data.artifact}</span> · {data.calibration_note}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <article className="cl-card p-5 bg-white">
              <h2 className="text-[16px] font-bold text-[#111613]">
                Reliability Diagram ({partition === "test" ? "Test — Historical" : "Validation"})
              </h2>
              <p className="text-[11px] text-[#89938D] mt-0.5 mb-2">
                Observed default rate vs. mean predicted probability across {data.bins.length} empirical bins.
              </p>
              <PlotlyChart data={reliabilityData} layout={reliabilityLayout} className="w-full h-[270px]" />
            </article>

            <article className="cl-card p-5 bg-white">
              <h2 className="text-[16px] font-bold text-[#111613]">
                Applicant Count per Bin (N={sumBinCounts.toLocaleString()})
              </h2>
              <p className="text-[11px] text-[#89938D] mt-0.5 mb-2">
                Sparse high-probability tail bins carry wider estimation uncertainty even when global ECE looks low.
              </p>
              <PlotlyChart data={countPlotData} layout={countLayout} className="w-full h-[270px]" />
            </article>
          </div>

          {/* Empirical Bins Table */}
          <article className="cl-card p-5 lg:p-6 bg-white space-y-3">
            <h2 className="text-[16px] font-bold text-[#111613]">
              Empirical Calibration Bins Table ({partition === "test" ? "Test Split — Historical Access" : "Validation Split"})
            </h2>
            <div className="overflow-x-auto rounded-xl border border-[#EEF2EE]">
              <table className="w-full text-left border-collapse text-[12px] min-w-[600px]">
                <thead>
                  <tr className="bg-[#F8FAF8] border-b border-[#E5EAE6] text-[10.5px] font-semibold text-[#555E57]">
                    <th className="py-2 px-3">Bin</th>
                    <th className="py-2 px-2 text-right">Applicants (N)</th>
                    <th className="py-2 px-2 text-right">Share</th>
                    <th className="py-2 px-2 text-right">Mean Predicted</th>
                    <th className="py-2 px-2 text-right">Observed Rate</th>
                    <th className="py-2 px-3 text-right">|Abs. Gap|</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EE] tabular-nums">
                  {data.bins.map((b) => (
                    <tr key={b.bin_index} className={b.count < 500 ? "bg-[#FEFCE8]/60" : "hover:bg-[#FAFBF9]"}>
                      <td className="py-2 px-3 font-semibold text-[#111613]">Bin {b.bin_index}</td>
                      <td className="py-2 px-2 text-right">{b.count.toLocaleString()}</td>
                      <td className="py-2 px-2 text-right text-[#89938D]">
                        {sumBinCounts > 0 ? `${((b.count / sumBinCounts) * 100).toFixed(2)}%` : "—"}
                      </td>
                      <td className="py-2 px-2 text-right">{(b.mean_predicted * 100).toFixed(2)}%</td>
                      <td className="py-2 px-2 text-right font-bold text-[#111613]">{(b.observed_rate * 100).toFixed(2)}%</td>
                      <td className={`py-2 px-3 text-right font-semibold ${b.abs_gap > 0.015 ? "text-[#B45309]" : "text-[#158444]"}`}>
                        {(b.abs_gap * 100).toFixed(2)} pp
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[10.5px] text-[#89938D] font-mono pt-1">
              Sources: {data.sources.join(" · ")}
            </p>
          </article>

          {/* Historical Calibration Method Comparison */}
          {data.historical_comparison_rows.length > 0 && (
            <article className="cl-card p-5 lg:p-6 bg-white space-y-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#111613]">
                  Historical Calibration Method Comparison (<span className="font-mono text-[13px]">reports/calibration_comparison.csv</span>)
                </h2>
                <p className="text-[11px] text-[#89938D]">
                  Separate archived Phase 8 comparison table — shown for methodology context, not combined with the active OOF bin plot above.
                </p>
              </div>
              <div className="overflow-x-auto rounded-xl border border-[#EEF2EE]">
                <table className="w-full text-left border-collapse text-[12px] min-w-[600px]">
                  <thead>
                    <tr className="bg-[#F8FAF8] border-b border-[#E5EAE6] text-[10.5px] font-semibold text-[#555E57]">
                      <th className="py-2 px-3">Model</th>
                      <th className="py-2 px-2">Calibration Method</th>
                      <th className="py-2 px-2 text-right">ROC-AUC</th>
                      <th className="py-2 px-2 text-right">PR-AUC</th>
                      <th className="py-2 px-2 text-right">Brier</th>
                      <th className="py-2 px-3 text-right">Log Loss</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EE] tabular-nums">
                    {data.historical_comparison_rows.map((r) => (
                      <tr key={`${r.model}-${r.calibration_method}`} className="hover:bg-[#FAFBF9]">
                        <td className="py-2 px-3 font-medium text-[#111613]">{r.model}</td>
                        <td className="py-2 px-2 text-[#555E57]">{r.calibration_method}</td>
                        <td className="py-2 px-2 text-right">{r.roc_auc.toFixed(4)}</td>
                        <td className="py-2 px-2 text-right">{r.pr_auc.toFixed(4)}</td>
                        <td className="py-2 px-2 text-right">{r.brier_score.toFixed(5)}</td>
                        <td className="py-2 px-3 text-right">{r.log_loss.toFixed(5)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}
        </>
      )}
    </div>
  );
}
