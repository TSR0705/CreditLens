"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import type { ModelBenchmarkRow } from "@/types";

const COLORS = ["#10543A", "#20865D", "#48C774", "#86EFAC", "#BBF7D0"];

export function ModelComparisonResearchCard({ rows }: { rows: ModelBenchmarkRow[] }) {
  // Compare distinct model families on the same default threshold (τ = 0.50) from Test CSV
  const baseRows = rows.filter((r) => r.threshold === 0.5 && (r.configuration.includes("Baseline") || r.configuration.includes("default cutoff")));
  const displayRows = (baseRows.length > 0 ? baseRows : rows)
    .slice()
    .sort((a, b) => b.roc_auc - a.roc_auc)
    .slice(0, 5);

  const minVal = 0.7;
  const maxVal = 0.8;
  const ticks = [0.7, 0.72, 0.74, 0.76, 0.78, 0.8];

  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <BarChart3 className="w-6 h-6 text-[#158444] stroke-[2.4] shrink-0" />
          <h2 className="text-[17px] font-bold text-[#111613]">
            Model Comparison{" "}
            <span className="font-normal text-[#555E57] text-[13.5px]">(Test Split, τ=0.50)</span>
          </h2>
        </div>
        <p className="text-[11px] text-[#89938D] mb-4">
          Live from <span className="font-mono">reports/model_comparison.csv</span> (Historical Access, N=46,127).
        </p>

        {displayRows.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#89938D]">No benchmark data loaded.</div>
        ) : (
          <>
            <div className="space-y-3.5">
              {displayRows.map((m, i) => {
                const widthPct = Math.min(100, Math.max(8, ((m.roc_auc - minVal) / (maxVal - minVal)) * 100));
                return (
                  <div
                    key={`${m.model_name}-${m.configuration}`}
                    className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3"
                  >
                    <span className="text-[12px] font-medium text-[#111613] truncate" title={`${m.model_name} — ${m.configuration}`}>
                      {m.model_name}
                    </span>

                    <div className="h-3.5 rounded-full bg-[#EEF2EE] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: COLORS[i % COLORS.length],
                        }}
                      />
                    </div>

                    <span className="text-[12.5px] font-bold text-[#111613] tabular-nums w-14 text-right">
                      {m.roc_auc.toFixed(4)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 pt-3 border-t border-[#EEF2EE]">
              <div className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3">
                <div className="w-full" />
                <div className="flex justify-between items-center text-[10.5px] font-medium text-[#89938D] px-1">
                  {ticks.map((t) => (
                    <span key={t} className="tabular-nums">
                      {t.toFixed(2)}
                    </span>
                  ))}
                </div>
                <div className="w-14" />
              </div>
              <p className="text-center text-[10.5px] font-medium text-[#555E57] mt-1.5">ROC-AUC (Test — Historical Access)</p>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
