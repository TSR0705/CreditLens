"use client";

import React from "react";
import { Layers } from "lucide-react";
import type { RiskFactorImpactData } from "@/types";

interface Props {
  factors?: RiskFactorImpactData[];
  explanationType?: string;
}

export function WhyThisPredictionCard({
  factors = [],
  explanationType = "ILLUSTRATIVE_HEURISTIC_FACTORS",
}: Props) {
  const isTreeShap = explanationType === "GENUINE_TREESHAP";
  const isNoShap = explanationType === "GENUINE_MODEL_NO_SHAP";
  const maxImpact =
    factors.length > 0 ? Math.max(...factors.map((f) => Math.abs(f.impact)), 0.01) : 1;

  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        {/* Header */}
        <div className="flex items-start gap-3 mb-4">
          <Layers className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-[17px] font-bold text-[#111613] leading-snug">
              Why This Prediction?{" "}
              <span className="font-normal text-[#555E57] text-[14px]">
                {isTreeShap
                  ? "(Local TreeSHAP)"
                  : isNoShap
                  ? "(Model Score)"
                  : "(Illustrative Heuristic Ratios)"}
              </span>
            </h2>
            <p className="text-[12px] text-[#89938D] mt-0.5">
              {isTreeShap
                ? "Local TreeSHAP log-odds contributions for this specific applicant from the frozen 256-feature XGBoost model."
                : isNoShap
                ? "Precomputed local TreeSHAP vectors exist only for the frozen test split (N=46,127)."
                : "Illustrative 6-input ratio weights for demonstration only (not TreeSHAP)."}
            </p>
          </div>
        </div>

        {factors.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[#EEF2EE] bg-[#F8FAF8] p-4 text-xs text-[#555E57]">
            No local factor explanation is stored for this applicant. We never attach another applicant&apos;s SHAP values or synthetic weights.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-4 mt-3 text-[10.5px] font-medium text-[#555E57]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                Increases risk (+)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#158444]" />
                Lowers risk (−)
              </span>
            </div>
            <ul className="mt-3.5 space-y-3.5">
              {factors.map((f, i) => {
                const widthPct = Math.min(100, Math.max(8, (Math.abs(f.impact) / maxImpact) * 100));
                const isRiskUp = f.direction === "+";
                const sign = isRiskUp ? "+" : "-";
                return (
                  <li
                    key={`${f.name}-${i}`}
                    className="grid grid-cols-[minmax(0,11.5rem)_1fr_auto] items-center gap-3"
                  >
                    <span className="text-[12.5px] font-medium text-[#111613] leading-snug break-words" title={f.name}>
                      {f.name}
                    </span>
                    <div className="h-3 rounded-full bg-[#EEF2EE] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: isRiskUp ? "#DC2626" : "#158444",
                        }}
                      />
                    </div>
                    <span
                      className={`text-[12.5px] font-bold tabular-nums w-16 text-right ${
                        isRiskUp ? "text-[#B91C1C]" : "text-[#158444]"
                      }`}
                    >
                      {sign}
                      {Math.abs(f.impact).toFixed(isTreeShap ? 4 : 3)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </article>
  );
}
