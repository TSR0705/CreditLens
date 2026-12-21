"use client";

import React from "react";
import { BarChart3, Check, CircleDot, Database, Layers, Shield } from "lucide-react";
import type { DecisionCurvesData, ExperimentsData, ProjectOverviewData } from "@/types";

interface Props {
  overview: ProjectOverviewData | null;
  experiments: ExperimentsData | null;
  decisionCurves: DecisionCurvesData | null;
}

export function KeyFindingsRow({ overview, experiments, decisionCurves }: Props) {
  const topDriver = overview?.top_risk_factors?.[0]?.display_name;
  const opt5 = decisionCurves?.optimal_by_ratio?.["5:1"];

  return (
    <article className="cl-card p-5 lg:p-6 bg-white">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <CircleDot className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0" />
          <h2 className="text-[17px] font-bold text-[#111613]">Key Findings</h2>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF5EE] text-[#158444] text-[12px] font-semibold">
          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
          <span>Live Artifact Summary</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-2">
        <div className="bg-[#EAF5EE] rounded-2xl p-4.5 flex items-start gap-3.5 shadow-2xs">
          <Layers className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-[15px] font-bold text-[#111613] leading-snug">
              {experiments ? `${experiments.total_experiments} Runs Logged` : "—"}
            </h3>
            <p className="text-[11.5px] text-[#555E57] mt-1 leading-snug">
              {experiments
                ? `${experiments.status_counts?.COMPLETED ?? 0} completed in experiment_registry.csv`
                : "Loading registry…"}
            </p>
          </div>
        </div>

        <div className="bg-[#FAFBF9] border border-[#EEF2EE] rounded-2xl p-4.5 flex items-start gap-3.5">
          <BarChart3 className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[20px] font-extrabold text-[#111613] tabular-nums leading-none">
                {overview ? overview.model_roc_auc.toFixed(4) : "—"}
              </span>
              <span className="text-[11px] font-bold text-[#555E57]">Val ROC-AUC</span>
            </div>
            <p className="text-[11px] text-[#89938D] mt-1 leading-snug">
              Phase 11 OOF calibrator (N=46,127)
            </p>
          </div>
        </div>

        <div className="bg-[#FAFBF9] border border-[#EEF2EE] rounded-2xl p-4.5 flex items-start gap-3.5">
          <Shield className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h3 className="text-[13.5px] font-bold text-[#111613] leading-snug truncate" title={topDriver}>
              {topDriver || "—"}
            </h3>
            <p className="text-[11px] text-[#555E57] mt-1 leading-snug">
              Rank-1 global SHAP driver (test split)
            </p>
          </div>
        </div>

        <div className="bg-[#FAFBF9] border border-[#EEF2EE] rounded-2xl p-4.5 flex items-start gap-3.5">
          <Database className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-[15px] font-bold text-[#111613] leading-snug">
              {opt5 ? `τ = ${opt5.threshold.toFixed(2)} (5:1)` : "—"}
            </h3>
            <p className="text-[11px] text-[#555E57] mt-1 leading-snug">
              {opt5
                ? `Recall ${(opt5.recall * 100).toFixed(1)}% · assumed FN:FP cost`
                : "Cost-optimal threshold (val)"}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
