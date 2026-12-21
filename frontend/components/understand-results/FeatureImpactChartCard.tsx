"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { PlotlyChart } from "@/components/charts/PlotlyChart";

interface FeatureImpactItem {
  name: string;
  subName?: string;
  value: number;
}

export function FeatureImpactChartCard({
  data = [],
  explanationType = "ILLUSTRATIVE_HEURISTIC_FACTORS",
}: {
  data?: FeatureImpactItem[];
  explanationType?: string;
}) {
  const isTreeShap = explanationType === "GENUINE_TREESHAP";
  const hasData = data.length > 0;

  const labels = data.map((d) => (d.subName ? `${d.name}<br>${d.subName}` : d.name));
  const values = data.map((d) => d.value);
  const colors = values.map((v) => (v >= 0 ? "#10543A" : "#6EE7B7"));
  const maxAbs = hasData ? Math.max(...values.map((v) => Math.abs(v)), 0.01) : 0.1;
  const bound = Math.ceil(maxAbs * 1.25 * 100) / 100;

  const plotData: Data[] = hasData
    ? [
        {
          type: "bar",
          x: labels,
          y: values,
          marker: { color: colors },
          text: values.map((v) => `${v >= 0 ? "+" : ""}${v.toFixed(isTreeShap ? 4 : 3)}`),
          textposition: "outside",
          cliponaxis: false,
          hovertemplate: `<b>%{x}</b><br>${isTreeShap ? "SHAP (log-odds)" : "Ratio weight"}: %{y:.4f}<extra></extra>`,
        },
      ]
    : [];

  const layout: Partial<Layout> = {
    margin: { l: 54, r: 16, t: 28, b: 56 },
    showlegend: false,
    xaxis: { tickfont: { size: 10, color: "#111613" }, fixedrange: true },
    yaxis: {
      title: { text: isTreeShap ? "SHAP Value (log-odds)" : "Heuristic Weight", font: { size: 10, color: "#89938D" } },
      range: [-bound, bound],
      zeroline: true,
      zerolinecolor: "#89938D",
      zerolinewidth: 1.2,
      gridcolor: "#EEF2EE",
      tickfont: { size: 9.5, color: "#89938D" },
      fixedrange: true,
    },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#ffffff", size: 11 } },
  };

  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-[#158444] stroke-[2.4] shrink-0" />
            <h2 className="text-[17px] font-bold text-[#111613]">
              {isTreeShap
                ? "Local Feature Impact (TreeSHAP)"
                : "Feature Impact (Illustrative Heuristic)"}
            </h2>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-medium text-[#111613]">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#10543A]" />
              <span>Increases Risk</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#6EE7B7]" />
              <span>Decreases Risk</span>
            </div>
          </div>
        </div>

        {hasData ? (
          <PlotlyChart data={plotData} layout={layout} className="w-full h-[250px]" />
        ) : (
          <div className="flex items-center justify-center h-[230px] rounded-xl border border-[#EEF2EE] bg-[#F8FAF8] text-xs text-[#555E57] px-4 text-center">
            No local feature impact vector is available for this applicant.
          </div>
        )}
      </div>
    </article>
  );
}
