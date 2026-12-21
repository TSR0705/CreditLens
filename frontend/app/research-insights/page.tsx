"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ResearchTabsRow, type ResearchTabId } from "@/components/research-insights/ResearchTabsRow";
import { KeyFindingsRow } from "@/components/research-insights/KeyFindingsRow";
import { ResearchOverviewCard } from "@/components/research-insights/ResearchOverviewCard";
import { OurContributionsCard } from "@/components/research-insights/OurContributionsCard";
import { ModelComparisonResearchCard } from "@/components/research-insights/ModelComparisonResearchCard";
import { ReadResearchCard } from "@/components/research-insights/ReadResearchCard";

// Methodology Tab Components
import { MethodologyOverviewFlowCard } from "@/components/research-insights/methodology/MethodologyOverviewFlowCard";
import { ModelingApproachCard } from "@/components/research-insights/methodology/ModelingApproachCard";
import { DatasetSetupCard } from "@/components/research-insights/methodology/DatasetSetupCard";
import { EvaluationMetricsCard } from "@/components/research-insights/methodology/EvaluationMetricsCard";
import { KeyDesignChoicesCard } from "@/components/research-insights/methodology/KeyDesignChoicesCard";

// Findings Tab Components
import { FindingsKpiRow } from "@/components/research-insights/findings/FindingsKpiRow";
import { ModelComparisonTestCard } from "@/components/research-insights/findings/ModelComparisonTestCard";
import { MultiRocCurveCard } from "@/components/research-insights/findings/MultiRocCurveCard";
import { FeatureImportanceShapCard } from "@/components/research-insights/findings/FeatureImportanceShapCard";
import { FindingsKeyInsightsCard } from "@/components/research-insights/findings/FindingsKeyInsightsCard";

// Limitations Tab Components
import { LimitationsHeaderRow } from "@/components/research-insights/limitations/LimitationsHeaderRow";
import { LimitationsGrid } from "@/components/research-insights/limitations/LimitationsGrid";
import { LimitationsTakeawayBanner } from "@/components/research-insights/limitations/LimitationsTakeawayBanner";

// Future Work Tab Components
import { FutureWorkHeaderRow } from "@/components/research-insights/future-work/FutureWorkHeaderRow";
import { FutureWorkDirectionsGrid } from "@/components/research-insights/future-work/FutureWorkDirectionsGrid";
import { RoadmapAndImpactRow } from "@/components/research-insights/future-work/RoadmapAndImpactRow";
import { FutureWorkTakeawayBanner } from "@/components/research-insights/future-work/FutureWorkTakeawayBanner";

import {
  ApiError,
  fetchDecisionCurves,
  fetchExperiments,
  fetchModelCurves,
  fetchProjectOverview,
  fetchResearchMetrics,
  fetchSubgroups,
} from "@/lib/api";
import type {
  DecisionCurvesData,
  ExperimentsData,
  ModelCurvesData,
  ProjectOverviewData,
  ResearchMetricsData,
  SubgroupsData,
} from "@/types";

export default function ResearchInsightsPage() {
  const [activeTab, setActiveTab] = useState<ResearchTabId>("overview");
  const [overview, setOverview] = useState<ProjectOverviewData | null>(null);
  const [metrics, setMetrics] = useState<ResearchMetricsData | null>(null);
  const [experiments, setExperiments] = useState<ExperimentsData | null>(null);
  const [subgroups, setSubgroups] = useState<SubgroupsData | null>(null);
  const [decisionCurves, setDecisionCurves] = useState<DecisionCurvesData | null>(null);
  const [rocCurves, setRocCurves] = useState<{ label: string; color: string; data: ModelCurvesData }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchProjectOverview("age"),
      fetchResearchMetrics(),
      fetchExperiments({ limit: 50 }),
      fetchSubgroups(),
      fetchDecisionCurves("5:1"),
      fetchModelCurves("test", "tuned_xgb_iso_oof"),
      fetchModelCurves("test", "lgbm_baseline"),
      fetchModelCurves("test", "lr_baseline"),
    ])
      .then(([ov, met, exp, sub, dec, cXgb, cLgbm, cLr]) => {
        if (cancelled) return;
        setOverview(ov);
        setMetrics(met);
        setExperiments(exp);
        setSubgroups(sub);
        setDecisionCurves(dec);
        setRocCurves([
          { label: "XGBoost (P11 OOF)", color: "#10543A", data: cXgb },
          { label: "LightGBM (P7)", color: "#34D399", data: cLgbm },
          { label: "Logistic Reg. (P7)", color: "#64748B", data: cLr },
        ]);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load research artifacts.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Research Insights
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Live research findings, experiments, decision analysis, and subgroup audits backed by committed artifacts.
          </p>
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#555E57]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#158444]" /> Loading research APIs…
          </span>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error}
        </div>
      )}

      <ResearchTabsRow activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === "overview" && (
        <div className="space-y-5">
          <KeyFindingsRow
            overview={overview}
            experiments={experiments}
            decisionCurves={decisionCurves}
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <ResearchOverviewCard />
            <OurContributionsCard />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <ModelComparisonResearchCard rows={metrics?.benchmarks ?? []} />
            <ReadResearchCard />
          </div>
        </div>
      )}

      {activeTab === "methodology" && (
        <div className="space-y-5">
          <MethodologyOverviewFlowCard />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            <ModelingApproachCard />
            <DatasetSetupCard overview={overview} />
            <EvaluationMetricsCard />
          </div>
          <KeyDesignChoicesCard />
        </div>
      )}

      {activeTab === "findings" && (
        <div className="space-y-5">
          <FindingsKpiRow metrics={metrics} overview={overview} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <ModelComparisonTestCard rows={metrics?.benchmarks ?? []} />
            <MultiRocCurveCard curves={rocCurves} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <FeatureImportanceShapCard
              factors={overview?.top_risk_factors ?? []}
              sampleSize={overview?.shap_context?.sample_size}
            />
            <FindingsKeyInsightsCard
              metrics={metrics}
              overview={overview}
              experiments={experiments}
              subgroups={subgroups}
              decisionCurves={decisionCurves}
            />
          </div>

          {/* Live E4 Decision Optimal Summary */}
          {decisionCurves && (
            <article className="cl-card p-5 bg-white">
              <h2 className="text-[15.5px] font-bold text-[#111613]">
                E4 Cost-Sensitive Operating Points (Validation Split)
              </h2>
              <p className="text-[11px] text-[#89938D] mt-0.5 mb-3">
                {decisionCurves.cost_assumption_disclosure} {decisionCurves.threshold_convention}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {Object.entries(decisionCurves.optimal_by_ratio).map(([ratio, row]) => (
                  <div key={ratio} className="rounded-xl bg-[#F8FAF8] border border-[#EEF2EE] p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#158444]">Ratio {ratio}</span>
                      <span className="text-xs font-extrabold tabular-nums text-[#111613]">τ = {row.threshold.toFixed(2)}</span>
                    </div>
                    <p className="text-[11px] text-[#555E57] mt-1.5 tabular-nums">
                      Recall {(row.recall * 100).toFixed(1)}% · Spec. {(row.specificity * 100).toFixed(1)}% · Cost/app {row.cost_per_applicant.toFixed(4)}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          )}

          {/* Live E7 Subgroup Audit Summary */}
          {subgroups && (
            <article className="cl-card p-5 bg-white">
              <h2 className="text-[15.5px] font-bold text-[#111613]">
                E7 Exploratory Subgroup Audit ({subgroups.evaluation_partition})
              </h2>
              <p className="text-[11px] text-[#92400E] bg-[#FEFCE8] border border-[#FEF08A] rounded-lg px-3 py-1.5 mt-2 mb-3">
                {subgroups.fairness_disclaimer}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead>
                    <tr className="border-b border-[#EEF2EE] text-[11px] font-semibold text-[#555E57]">
                      <th className="py-2 px-2">Dimension / Group</th>
                      <th className="py-2 px-2 text-right">N</th>
                      <th className="py-2 px-2 text-right">Default Rate</th>
                      <th className="py-2 px-2 text-right">ROC-AUC (95% CI)</th>
                      <th className="py-2 px-2 text-right">PR-AUC</th>
                      <th className="py-2 px-2 text-right">ECE</th>
                      <th className="py-2 px-2 text-right">Flag Rate (τ=0.16)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F2]">
                    {subgroups.subgroups.map((s) => (
                      <tr key={`${s.dimension}-${s.subgroup_name}`} className="hover:bg-[#F8FAF8]">
                        <td className="py-2 px-2 font-medium text-[#111613]">
                          {s.subgroup_name}{" "}
                          <span className="text-[10px] text-[#89938D]">({s.dimension})</span>
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">{s.sample_size.toLocaleString()}</td>
                        <td className="py-2 px-2 text-right tabular-nums">{s.default_rate.toFixed(2)}%</td>
                        <td className="py-2 px-2 text-right tabular-nums">{s.roc_auc_ci || "N/A"}</td>
                        <td className="py-2 px-2 text-right tabular-nums">{s.pr_auc != null ? s.pr_auc.toFixed(4) : "N/A"}</td>
                        <td className="py-2 px-2 text-right tabular-nums">{s.ece.toFixed(4)}</td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {s.flag_rate_at_016 != null ? `${(s.flag_rate_at_016 * 100).toFixed(1)}%` : "N/A"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}
        </div>
      )}

      {activeTab === "limitations" && (
        <div className="space-y-5">
          <LimitationsHeaderRow />
          <LimitationsGrid />
          <LimitationsTakeawayBanner />
        </div>
      )}

      {activeTab === "future_work" && (
        <div className="space-y-5">
          <FutureWorkHeaderRow />
          <FutureWorkDirectionsGrid />
          <RoadmapAndImpactRow />
          <FutureWorkTakeawayBanner />
        </div>
      )}
    </div>
  );
}
