"use client";

import React from "react";
import { Layers } from "lucide-react";
import type { RiskFactorData } from "@/types";

const BAR_COLORS = ["bg-[#10543A]", "bg-[#20865D]", "bg-[#48C774]", "bg-[#86EFAC]", "bg-[#BBF7D0]"];

export function FeatureImportanceShapCard({
  factors,
  sampleSize,
}: {
  factors: RiskFactorData[];
  sampleSize?: number;
}) {
  const maxVal = factors.length > 0 ? Math.max(...factors.map((f) => f.mean_abs_shap), 0.05) * 1.05 : 0.5;

  return (
    <article className="cl-card p-5 sm:p-6 bg-white flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#158444] shrink-0" />
          <h2 className="text-[15px] sm:text-[16px] font-bold text-[#111613] tracking-tight">
            Global Feature Importance (TreeSHAP)
          </h2>
        </div>
        <p className="text-[12px] text-[#555E57] mt-0.5">
          Mean |SHAP| (log-odds) on frozen test split{sampleSize ? ` (N=${sampleSize.toLocaleString()})` : ""}.
        </p>
      </div>

      {factors.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#89938D]">No global SHAP data loaded.</div>
      ) : (
        <div className="mt-5 space-y-3.5">
          {factors.map((feat, idx) => {
            const widthPercent = Math.min(100, Math.max(6, (feat.mean_abs_shap / maxVal) * 100));
            return (
              <div key={feat.feature} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3">
                <div className="text-[12px] font-medium text-[#111613] truncate" title={feat.feature}>
                  {feat.display_name}
                </div>
                <div className="h-3.5 bg-[#EEF2EE] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                    style={{ width: `${widthPercent}%` }}
                  />
                </div>
                <span className="text-[12px] font-bold text-[#111613] tabular-nums w-14 text-right">
                  {feat.mean_abs_shap.toFixed(4)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
