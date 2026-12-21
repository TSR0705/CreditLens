"use client";

import React from "react";
import { Check, Layers } from "lucide-react";
import type { ModelBenchmarkRow } from "@/types";

interface Props {
  rows: ModelBenchmarkRow[];
  loading?: boolean;
  error?: string | null;
}

export function ModelComparisonCard({ rows, loading, error }: Props) {
  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        <div className="flex items-start gap-3 mb-4">
          <Layers className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-[17px] font-bold text-[#111613] leading-snug">
              Canonical Recorded Table — Test Split (Historical Access)
            </h2>
            <p className="text-[11.5px] text-[#89938D] mt-0.5">
              Separate source: <span className="font-mono">reports/model_comparison.csv</span> (Phases 7–8 recorded runs, N=46,127). Includes Random Forest (not re-scored above) and Phase 8 val-fit calibrator (served Phase 11 OOF calibrator is selectable in the re-scored view above).
            </p>
          </div>
        </div>

        {error ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
        ) : loading ? (
          <div className="py-10 text-center text-xs text-[#89938D]">Loading benchmark table…</div>
        ) : rows.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#89938D]">No benchmark rows returned by API.</div>
        ) : (
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEF2EE] text-[11px] font-semibold text-[#111613]">
                  <th className="py-2.5 px-2.5">Model / Strategy</th>
                  <th className="py-2.5 px-2 text-center">τ</th>
                  <th className="py-2.5 px-2 text-center">ROC-AUC</th>
                  <th className="py-2.5 px-2 text-center">PR-AUC</th>
                  <th className="py-2.5 px-2 text-center">Brier</th>
                  <th className="py-2.5 px-2 text-center">ECE</th>
                  <th className="py-2.5 px-2 text-center">Recall</th>
                </tr>
              </thead>
              <tbody className="text-[12px]">
                {rows.map((r, i) => {
                  const isHighlighted =
                    r.model_name.startsWith("Calibrated") && r.configuration.includes("1:5");
                  return (
                    <tr
                      key={`${r.model_name}-${r.configuration}-${i}`}
                      className={`border-b border-[#F2F4F2] last:border-0 ${
                        isHighlighted ? "bg-[#EAF5EE]/70 font-semibold" : "hover:bg-[#F8FAF8]"
                      }`}
                    >
                      <td className="py-2 px-2.5 text-[#111613]">
                        <div className="flex items-center gap-1.5">
                          {isHighlighted && (
                            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#158444] text-white shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                          <span className="font-semibold">{r.model_name}</span>
                        </div>
                        <p className="text-[10.5px] text-[#667085] font-normal">{r.configuration}</p>
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums text-[#555E57]">
                        {r.threshold.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.roc_auc.toFixed(4)}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.pr_auc.toFixed(4)}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.brier_score.toFixed(4)}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.ece.toFixed(4)}</td>
                      <td className="py-2 px-2 text-center tabular-nums">
                        {(r.recall * 100).toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="text-[10.5px] text-[#667085] mt-3 leading-relaxed border-t border-[#F2F4F2] pt-2.5">
              <strong>Note on Phase 8 val-fit calibrator:</strong> Recorded CSV reports ROC-AUC <span className="tabular-nums">0.7883</span>, PR-AUC <span className="tabular-nums">0.2692</span>, ECE <span className="tabular-nums">0.0045</span>; re-scored <span className="font-mono">frozen_model_rescoring.json</span> reports <span className="tabular-nums">0.7884</span>, <span className="tabular-nums">0.2715</span>, <span className="tabular-nums">0.0044</span> (identical Brier <span className="tabular-nums">0.0661</span> and Log Loss <span className="tabular-nums">0.2387</span>) due to step-function tie-handling in isotonic calibration.
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
