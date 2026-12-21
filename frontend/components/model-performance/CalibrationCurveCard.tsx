"use client";

import React from "react";
import { CircleDot } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";

interface Props {
  reliability: [number, number, number][];
  ece?: number | null;
  partitionLabel: string;
  modelLabel: string;
  loading?: boolean;
  error?: string | null;
}

export function CalibrationCurveCard({
  reliability,
  ece,
  partitionLabel,
  modelLabel,
  loading,
  error,
}: Props) {
  const hasCurve = reliability.length > 0;
  const pred = reliability.map((r) => r[0]);
  const obs = reliability.map((r) => r[1]);
  const counts = reliability.map((r) => r[2]);

  const data: Data[] = hasCurve
    ? [
        {
          type: "scatter",
          mode: "lines",
          x: [0, 1],
          y: [0, 1],
          line: { color: "#98A2B3", width: 1.2, dash: "dash" },
          hoverinfo: "skip",
          name: "Perfect calibration",
        },
        {
          type: "scatter",
          mode: "lines+markers",
          x: pred,
          y: obs,
          line: { color: "#158444", width: 2.3 },
          marker: { color: "#158444", size: 7, line: { color: "#fff", width: 1.5 } },
          customdata: counts.map((c) => c.toLocaleString()),
          hovertemplate:
            "Mean predicted: %{x:.3f}<br>Observed default: %{y:.3f}<br>Applicants in bin: %{customdata}<extra></extra>",
          name: modelLabel,
        },
      ]
    : [];

  const layout: Partial<Layout> = {
    margin: { l: 44, r: 14, t: 18, b: 40 },
    showlegend: false,
    xaxis: {
      title: { text: "Mean Predicted Probability", font: { size: 10, color: "#555E57" } },
      range: [0, 1],
      tickfont: { size: 9.5, color: "#89938D" },
      gridcolor: "#EEF1EE",
      fixedrange: true,
    },
    yaxis: {
      title: { text: "Observed Default Rate", font: { size: 10, color: "#555E57" } },
      range: [0, 1.02],
      tickfont: { size: 9.5, color: "#89938D" },
      gridcolor: "#EEF1EE",
      fixedrange: true,
    },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#ffffff", size: 11 } },
  };

  return (
    <article className="cl-card p-5 flex flex-col justify-between h-full bg-white">
      <div>
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-start gap-2.5">
            <CircleDot className="w-5 h-5 text-[#158444] stroke-[2.3] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-[16px] font-bold text-[#111613] leading-snug">
                Reliability Diagram
              </h2>
              <p className="text-[11px] text-[#89938D] mt-0.5">{partitionLabel}</p>
            </div>
          </div>
          {ece != null && (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EAF5EE] text-[#158444] tabular-nums shrink-0">
              ECE {ece.toFixed(4)}
            </span>
          )}
        </div>
        {error ? (
          <div className="h-[205px] flex items-center justify-center text-xs text-danger text-center px-3">
            {error}
          </div>
        ) : hasCurve ? (
          <div className={loading ? "opacity-60" : ""}>
            <PlotlyChart data={data} layout={layout} className="w-full h-[205px]" />
          </div>
        ) : (
          <div className="h-[205px] flex items-center justify-center text-xs text-[#89938D]">
            {loading ? "Loading curve artifact…" : "Reliability bins unavailable."}
          </div>
        )}
      </div>
      <p className="text-[10px] text-[#89938D] mt-1 truncate">
        {hasCurve ? `${reliability.length} empirical bins (dashed = perfect)` : "Source: frozen_model_curves.json"}
      </p>
    </article>
  );
}
