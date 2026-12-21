"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";

interface Props {
  recall: number[];
  precision: number[];
  prAuc?: number | null;
  partitionLabel: string;
  modelLabel: string;
  loading?: boolean;
  error?: string | null;
}

export function PrCurveCard({
  recall,
  precision,
  prAuc,
  partitionLabel,
  modelLabel,
  loading,
  error,
}: Props) {
  const hasCurve = recall.length > 1 && precision.length === recall.length;

  const data: Data[] = hasCurve
    ? [
        {
          type: "scatter",
          mode: "lines",
          x: recall,
          y: precision,
          line: { color: "#158444", width: 2.3 },
          fill: "tozeroy",
          fillcolor: "rgba(21, 132, 68, 0.10)",
          name: modelLabel,
          hovertemplate: "Recall: %{x:.3f}<br>Precision: %{y:.3f}<extra></extra>",
        },
        {
          type: "scatter",
          mode: "lines",
          x: [0, 1],
          y: [0.0807, 0.0807],
          line: { color: "#98A2B3", width: 1.2, dash: "dash" },
          hovertemplate: "Base prevalence: 8.07%<extra></extra>",
          name: "Prevalence",
        },
      ]
    : [];

  const layout: Partial<Layout> = {
    margin: { l: 44, r: 14, t: 18, b: 40 },
    showlegend: false,
    xaxis: {
      title: { text: "Recall", font: { size: 10, color: "#555E57" } },
      range: [0, 1],
      tickfont: { size: 9.5, color: "#89938D" },
      gridcolor: "#EEF1EE",
      fixedrange: true,
    },
    yaxis: {
      title: { text: "Precision", font: { size: 10, color: "#555E57" } },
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
            <BarChart3 className="w-5 h-5 text-[#158444] stroke-[2.3] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-[16px] font-bold text-[#111613] leading-snug">
                Precision–Recall Curve
              </h2>
              <p className="text-[11px] text-[#89938D] mt-0.5">{partitionLabel}</p>
            </div>
          </div>
          {prAuc != null && (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EAF5EE] text-[#158444] tabular-nums shrink-0">
              PR-AUC {prAuc.toFixed(4)}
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
            {loading ? "Loading curve artifact…" : "Curve artifact unavailable."}
          </div>
        )}
      </div>
      <p className="text-[10px] text-[#89938D] mt-1 truncate" title="paper/final/repro/frozen_model_curves.json">
        Dotted line: 8.07% class prevalence
      </p>
    </article>
  );
}
