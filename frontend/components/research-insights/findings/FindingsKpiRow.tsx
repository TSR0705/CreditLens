"use client";

import React from "react";
import { BarChart3, Check, Layers, Shield, Target } from "lucide-react";
import type { ProjectOverviewData, ResearchMetricsData } from "@/types";

interface Props {
  metrics: ResearchMetricsData | null;
  overview: ProjectOverviewData | null;
}

export function FindingsKpiRow({ metrics, overview }: Props) {
  const testCal = metrics?.test_evaluation;
  const lgbm = metrics?.benchmarks.find((b) => b.model_name === "LightGBM");
  const diffVsLgbm =
    testCal?.roc_auc != null && lgbm != null ? testCal.roc_auc - lgbm.roc_auc : null;
  const topDriver = overview?.top_risk_factors?.[0];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      <article className="cl-card p-5 bg-white flex items-start gap-3.5">
        <Target className="w-6 h-6 text-[#158444] shrink-0 mt-0.5 stroke-[2.2]" />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Finalist Model</p>
          <p className="text-[20px] sm:text-[22px] font-extrabold text-[#111613] tracking-tight mt-1 leading-tight">
            XGBoost
          </p>
          <div className="mt-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EAF5EE] text-[#158444] text-[11px] font-semibold">
              <Check className="w-3 h-3 stroke-[2.8]" />
              <span>Isotonic Calibrated</span>
            </span>
          </div>
        </div>
      </article>

      <article className="cl-card p-5 bg-white flex items-start gap-3.5">
        <BarChart3 className="w-6 h-6 text-[#158444] shrink-0 mt-0.5 stroke-[2.2]" />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Test ROC-AUC (CSV)</p>
          <p className="text-[22px] sm:text-[24px] font-extrabold text-[#111613] tracking-tight tabular-nums mt-1 leading-tight">
            {testCal?.roc_auc != null ? testCal.roc_auc.toFixed(4) : "—"}
          </p>
          <p className="text-[11px] font-medium text-[#158444] mt-1.5 tabular-nums">
            {diffVsLgbm != null
              ? `${diffVsLgbm >= 0 ? "+" : ""}${diffVsLgbm.toFixed(4)} vs LightGBM (test)`
              : "Historical access split"}
          </p>
        </div>
      </article>

      <article className="cl-card p-5 bg-white flex items-start gap-3.5">
        <Shield className="w-6 h-6 text-[#158444] shrink-0 mt-0.5 stroke-[2.2]" />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Default Rate</p>
          <p className="text-[22px] sm:text-[24px] font-extrabold text-[#111613] tracking-tight tabular-nums mt-1 leading-tight">
            {overview ? `${overview.default_rate.toFixed(2)}%` : "—"}
          </p>
          <p className="text-[11px] font-medium text-[#555E57] mt-1.5">
            {overview ? `${overview.total_defaults.toLocaleString()} / ${overview.total_applicants.toLocaleString()}` : "Overall dataset"}
          </p>
        </div>
      </article>

      <article className="cl-card p-5 bg-white flex items-start gap-3.5">
        <Layers className="w-6 h-6 text-[#158444] shrink-0 mt-0.5 stroke-[2.2]" />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Top SHAP Driver</p>
          <p className="text-[14px] sm:text-[15px] font-bold text-[#111613] tracking-tight mt-1 leading-snug truncate" title={topDriver?.feature}>
            {topDriver ? topDriver.display_name : "—"}
          </p>
          <p className="text-[11px] font-medium text-[#555E57] mt-1 tabular-nums">
            {topDriver ? `Mean |SHAP|: ${topDriver.mean_abs_shap.toFixed(4)} (test)` : "Frozen test split"}
          </p>
        </div>
      </article>
    </div>
  );
}
