"use client";

import React from "react";
import { TrendingUp } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";
import type { ModelCurvesData } from "@/types";

interface Props {
  curves: { label: string; color: string; data: ModelCurvesData }[];
}

export function MultiRocCurveCard({ curves }: Props) {
  const hasCurves = curves.length > 0;

  const plotData: Data[] = hasCurves
    ? [
        ...curves.map((c) => ({
          type: "scatter" as const,
          mode: "lines" as const,
          x: c.data.fpr,
          y: c.data.tpr,
          line: { color: c.color, width: 2.2 },
          name: `${c.label} (${c.data.metrics ? c.data.metrics.roc_auc.toFixed(4) : "—"})`,
          hovertemplate: `<b>${c.label}</b><br>FPR: %{x:.3f}<br>TPR: %{y:.3f}<extra></extra>`,
        })),
        {
          type: "scatter" as const,
          mode: "lines" as const,
          x: [0, 1],
          y: [0, 1],
          line: { color: "#98A2B3", width: 1.2, dash: "dash" as const },
          name: "Random (0.50)",
          hoverinfo: "skip" as const,
        },
      ]
    : [];

  const layout: Partial<Layout> = {
    margin: { l: 46, r: 16, t: 18, b: 44 },
    legend: { orientation: "h", y: -0.24, font: { size: 10, color: "#111613" } },
    xaxis: {
      title: { text: "False Positive Rate", font: { size: 10.5, color: "#555E57" } },
      range: [0, 1],
      gridcolor: "#EEF1EE",
      tickfont: { size: 9.5, color: "#89938D" },
      fixedrange: true,
    },
    yaxis: {
      title: { text: "True Positive Rate", font: { size: 10.5, color: "#555E57" } },
      range: [0, 1.02],
      gridcolor: "#EEF1EE",
      tickfont: { size: 9.5, color: "#89938D" },
      fixedrange: true,
    },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#ffffff", size: 11 } },
  };

  return (
    <article className="cl-card p-5 sm:p-6 bg-white flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#158444] shrink-0" />
          <h2 className="text-[15px] sm:text-[16px] font-bold text-[#111613] tracking-tight">
            Multi-Model ROC Curve (Test — Historical Access)
          </h2>
        </div>
        <p className="text-[11.5px] text-[#555E57] mt-0.5">
          Real re-scored curves from <span className="font-mono">frozen_model_curves.json</span> (RF 618 MB omitted from re-scoring).
        </p>
      </div>

      {hasCurves ? (
        <div className="mt-3">
          <PlotlyChart data={plotData} layout={layout} className="w-full h-[270px]" />
        </div>
      ) : (
        <div className="h-[260px] flex items-center justify-center text-xs text-[#89938D]">
          Loading real ROC curves…
        </div>
      )}
    </article>
  );
}
