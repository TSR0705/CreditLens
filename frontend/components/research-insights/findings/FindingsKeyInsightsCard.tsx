"use client";

import React from "react";
import { Check, Lightbulb } from "lucide-react";
import type {
  DecisionCurvesData,
  ExperimentsData,
  ProjectOverviewData,
  ResearchMetricsData,
  SubgroupsData,
} from "@/types";

interface Props {
  metrics: ResearchMetricsData | null;
  overview: ProjectOverviewData | null;
  experiments: ExperimentsData | null;
  subgroups: SubgroupsData | null;
  decisionCurves: DecisionCurvesData | null;
}

export function FindingsKeyInsightsCard({
  metrics,
  overview,
  experiments,
  subgroups,
  decisionCurves,
}: Props) {
  const stdStab = experiments?.shap_stability.find((s) => s.strategy.toLowerCase().includes("standard"));
  const smoteStab = experiments?.shap_stability.find((s) => s.strategy.toLowerCase().includes("smote"));
  const opt5 = decisionCurves?.optimal_by_ratio?.["5:1"];
  const female = subgroups?.subgroups.find((s) => s.subgroup_name === "Female (F)");
  const male = subgroups?.subgroups.find((s) => s.subgroup_name === "Male (M)");

  const items = [
    metrics?.test_evaluation?.roc_auc != null
      ? `Calibrated XGBoost (Phase 8 CSV, test historical access) reports ROC-AUC ${metrics.test_evaluation.roc_auc.toFixed(4)}, PR-AUC ${metrics.test_evaluation.pr_auc?.toFixed(4) ?? "—"}, ECE ${metrics.test_evaluation.ece?.toFixed(4) ?? "—"}.`
      : "Loading canonical test benchmark results…",
    overview?.top_risk_factors?.length
      ? `Top global SHAP driver (test split): ${overview.top_risk_factors[0].display_name} (${overview.top_risk_factors[0].mean_abs_shap.toFixed(4)} mean |SHAP|), followed by ${overview.top_risk_factors[1]?.display_name ?? "—"}.`
      : "Loading global SHAP drivers…",
    stdStab && smoteStab
      ? `E5 SHAP stability (15 retrains, N=5,000): Standard XGBoost Kendall's τ = ${stdStab.mean_kendall_tau.toFixed(4)} (${(stdStab.top10_overlap * 100).toFixed(1)}% top-10 overlap) vs SMOTE τ = ${smoteStab.mean_kendall_tau.toFixed(4)}.`
      : "Loading E5 stability metrics…",
    opt5
      ? `E4 decision analysis (validation, assumed 5:1 FN:FP cost ratio): optimal threshold τ=${opt5.threshold.toFixed(2)} achieves ${(opt5.recall * 100).toFixed(1)}% recall and ${(opt5.specificity * 100).toFixed(1)}% specificity.`
      : "Loading E4 threshold optimization…",
    female && male && female.roc_auc != null && male.roc_auc != null
      ? `E7 exploratory validation subgroup audit: Female ROC-AUC ${female.roc_auc.toFixed(4)} (N=${female.sample_size.toLocaleString()}) vs Male ${male.roc_auc.toFixed(4)} (N=${male.sample_size.toLocaleString()}). Not a fairness certification.`
      : "Loading E7 subgroup audit…",
  ];

  return (
    <article className="cl-card p-5 sm:p-6 bg-white flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-[#158444] shrink-0" />
          <h2 className="text-[15px] sm:text-[16px] font-bold text-[#111613] tracking-tight">
            Empirical Research Takeaways
          </h2>
        </div>

        <div className="mt-4 space-y-3.5">
          {items.map((text, idx) => (
            <div key={idx} className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-[#158444] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
              <p className="text-[12px] text-[#222924] leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
