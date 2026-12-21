"use client";

import React from "react";
import { BarChart3, Check } from "lucide-react";
import type { ModelBenchmarkRow } from "@/types";

export function ModelComparisonTestCard({ rows }: { rows: ModelBenchmarkRow[] }) {
  return (
    <article className="cl-card p-5 sm:p-6 bg-white flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#158444] shrink-0" />
          <h2 className="text-[15px] sm:text-[16px] font-bold text-[#111613] tracking-tight">
            Model Comparison — Test Split (Historical Access)
          </h2>
        </div>
        <p className="text-[11.5px] text-[#555E57] mt-0.5">
          Live rows from <span className="font-mono">reports/model_comparison.csv</span> (N=46,127).
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#89938D]">No benchmark rows available.</div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#F0F2F0] text-[11px] font-semibold text-[#555E57]">
                <th className="py-2 px-2 text-left">Model</th>
                <th className="py-2 px-2 text-center">τ</th>
                <th className="py-2 px-2 text-right">ROC-AUC</th>
                <th className="py-2 px-2 text-right">PR-AUC</th>
                <th className="py-2 px-2 text-right">Brier</th>
                <th className="py-2 px-2 text-right">ECE</th>
              </tr>
            </thead>
            <tbody className="text-[11.5px] divide-y divide-[#F5F7F5]">
              {rows.map((row, idx) => {
                const isSelected =
                  row.model_name.startsWith("Calibrated") && row.configuration.includes("1:5");
                return (
                  <tr
                    key={`${row.model_name}-${row.configuration}-${idx}`}
                    className={isSelected ? "bg-[#EAF5EE]/70 font-semibold" : "hover:bg-[#F8FAF8]"}
                  >
                    <td className="py-2 px-2 text-[#111613]">
                      <div className="flex items-center gap-1.5">
                        {isSelected && (
                          <span className="w-3.5 h-3.5 rounded-full bg-[#158444] text-white inline-flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                        <span className="font-semibold">{row.model_name}</span>
                      </div>
                      <p className="text-[10px] text-[#667085] font-normal">{row.configuration}</p>
                    </td>
                    <td className="py-2 px-2 text-center tabular-nums">{row.threshold.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{row.roc_auc.toFixed(4)}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{row.pr_auc.toFixed(4)}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{row.brier_score.toFixed(4)}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{row.ece.toFixed(4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
