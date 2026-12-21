"use client";

import React, { useEffect, useState } from "react";
import { MetricCardsRow, METRIC_ICONS, type MetricItem } from "@/components/model-performance/MetricCardsRow";
import { RocCurveCard } from "@/components/model-performance/RocCurveCard";
import { PrCurveCard } from "@/components/model-performance/PrCurveCard";
import { CalibrationCurveCard } from "@/components/model-performance/CalibrationCurveCard";
import { ModelComparisonCard } from "@/components/model-performance/ModelComparisonCard";
import { KeyInsightsCard } from "@/components/model-performance/KeyInsightsCard";
import { ApiError, fetchCalibrationBins, fetchModelCurves, fetchResearchMetrics } from "@/lib/api";
import type { CalibrationBinsData, ModelCurvesData, ResearchMetricsData } from "@/types";

const MODEL_OPTIONS = [
  { key: "tuned_xgb_iso_oof", label: "Tuned XGBoost + Phase 11 OOF Isotonic (Served)" },
  { key: "tuned_xgb_iso_val_fit", label: "Tuned XGBoost + Phase 8 Val-Fit Isotonic (Legacy)" },
  { key: "tuned_xgb", label: "Tuned XGBoost (Uncalibrated)" },
  { key: "xgb_baseline", label: "XGBoost Baseline (Phase 7)" },
  { key: "lgbm_baseline", label: "LightGBM Baseline (Phase 7)" },
  { key: "lr_baseline", label: "Logistic Regression Baseline (Phase 7)" },
];

export default function ModelPerformancePage() {
  const [partition, setPartition] = useState<"val" | "test">("val");
  const [modelKey, setModelKey] = useState<string>("tuned_xgb_iso_oof");
  const [metrics, setMetrics] = useState<ResearchMetricsData | null>(null);
  const [curves, setCurves] = useState<ModelCurvesData | null>(null);
  const [calBins, setCalBins] = useState<CalibrationBinsData | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);
  const [curvesError, setCurvesError] = useState<string | null>(null);
  const [loadingCurves, setLoadingCurves] = useState(true);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchResearchMetrics()
      .then((d) => {
        if (cancelled) return;
        setMetrics(d);
        setMetricsError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setMetricsError(err instanceof ApiError ? err.message : "Could not load metrics");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMetrics(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchModelCurves(partition, modelKey),
      fetchCalibrationBins(partition, modelKey),
    ])
      .then(([d, cb]) => {
        if (cancelled) return;
        setCurves(d);
        setCalBins(cb);
        setCurvesError(null);
      })
      .catch((err) => {
        if (!cancelled) setCurvesError(err instanceof ApiError ? err.message : "Could not load curves");
      })
      .finally(() => {
        if (!cancelled) setLoadingCurves(false);
      });
    return () => {
      cancelled = true;
    };
  }, [partition, modelKey]);

  const isVal = partition === "val";
  const matched = curves?.metrics;
  const activeModelLabel =
    curves?.model_label || MODEL_OPTIONS.find((m) => m.key === modelKey)?.label || modelKey;
  const nLabel = curves?.sample_size ? `N=${curves.sample_size.toLocaleString()}` : "N=46,127";
  const partitionLabel = isVal
    ? `Validation (${nLabel}) · Re-scored`
    : `Test — Historical Access (${nLabel}) · Re-scored`;

  const metricCards: MetricItem[] = [
    {
      name: "ROC-AUC",
      value: matched ? matched.roc_auc.toFixed(4) : "—",
      subtext: `${isVal ? "Validation" : "Test (Historical)"} · ${modelKey}`,
      icon: METRIC_ICONS.roc,
    },
    {
      name: "PR-AUC",
      value: matched ? matched.pr_auc.toFixed(4) : "—",
      subtext: `Minority class (${nLabel})`,
      icon: METRIC_ICONS.pr,
    },
    {
      name: "Brier Score",
      value: matched ? matched.brier.toFixed(4) : "—",
      subtext: "Lower is better",
      icon: METRIC_ICONS.brier,
    },
    {
      name: "ECE (10-bin)",
      value: matched ? matched.ece.toFixed(4) : "—",
      subtext: modelKey === "tuned_xgb_iso_val_fit" && isVal ? "In-sample on val!" : "Same config as curves",
      icon: METRIC_ICONS.ece,
    },
    {
      name: "Log Loss",
      value: matched ? matched.log_loss.toFixed(4) : "—",
      subtext: "Cross-entropy (lower is better)",
      icon: METRIC_ICONS.logloss,
    },
  ];

  const insights = [
    `Active view: ${activeModelLabel} on ${partitionLabel}. All 5 KPIs above and all 3 curves below come from the exact same re-scored prediction vector.`,
    curves?.calibration_note || "Select a model variant above to inspect its calibration methodology.",
    `Artifact loaded: ${curves?.artifact || modelKey} (source: frozen_model_curves.json + frozen_model_rescoring.json).`,
    `Section below is intentionally separated: reports/model_comparison.csv stores the canonical Phase 7–8 recorded test table (it includes Random Forest 618 MB and Phase 8 val-fit tie-handling values, not Phase 11 OOF).`,
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Model Performance
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Re-scored KPIs and curves are strictly locked to the same model, calibrator, and evaluation split.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <select
            aria-label="Select model variant"
            value={modelKey}
            onChange={(e) => {
              setLoadingCurves(true);
              setModelKey(e.target.value);
            }}
            className="h-9 rounded-full border border-[#D5DDD7] bg-white px-3.5 text-xs font-semibold text-[#111613] focus:outline-none focus:border-[#158444]"
          >
            {MODEL_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-full border border-[#D5DDD7] bg-white p-1">
            <button
              type="button"
              onClick={() => {
                if (partition !== "val") {
                  setLoadingCurves(true);
                  setPartition("val");
                }
              }}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                isVal ? "bg-[#158444] text-white" : "text-[#555E57] hover:text-[#111613]"
              }`}
            >
              Validation
            </button>
            <button
              type="button"
              onClick={() => {
                if (partition !== "test") {
                  setLoadingCurves(true);
                  setPartition("test");
                }
              }}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                !isVal ? "bg-[#158444] text-white" : "text-[#555E57] hover:text-[#111613]"
              }`}
            >
              Test (Historical)
            </button>
          </div>
        </div>
      </div>

      {/* Provenance banner for the active re-scored configuration */}
      <div className="rounded-xl border border-[#DEEDE2] bg-[#F4F9F6] px-4 py-2.5 text-[11.5px] text-[#1F2923] flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-[#158444]">Re-scored View:</strong> {activeModelLabel} ·{" "}
          <strong>{partitionLabel}</strong>
          {modelKey === "tuned_xgb_iso_val_fit" && isVal && (
            <span className="ml-2 font-semibold text-[#B54708]">
              (Warning: calibrator was fitted in-sample on this validation split.)
            </span>
          )}
        </span>
        <span className="font-mono text-[10.5px] text-[#555E57]">{curves?.artifact || modelKey}</span>
      </div>

      {curvesError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {curvesError}
        </div>
      )}

      <MetricCardsRow metrics={metricCards} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        <RocCurveCard
          fpr={curves?.fpr ?? []}
          tpr={curves?.tpr ?? []}
          auc={matched?.roc_auc ?? null}
          partitionLabel={partitionLabel}
          modelLabel={modelKey}
          loading={loadingCurves}
          error={curvesError}
        />
        <PrCurveCard
          recall={curves?.recall ?? []}
          precision={curves?.precision ?? []}
          prAuc={matched?.pr_auc ?? null}
          partitionLabel={partitionLabel}
          modelLabel={modelKey}
          loading={loadingCurves}
          error={curvesError}
        />
        <CalibrationCurveCard
          reliability={curves?.reliability ?? []}
          ece={matched?.ece ?? null}
          partitionLabel={partitionLabel}
          modelLabel={modelKey}
          loading={loadingCurves}
          error={curvesError}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <ModelComparisonCard
            rows={metrics?.benchmarks ?? []}
            loading={loadingMetrics}
            error={metricsError}
          />
        </div>
        <div className="lg:col-span-4">
          <KeyInsightsCard items={insights} />
        </div>
      </div>

      {/* Live empirical calibration bins from /api/model/calibration-bins */}
      {calBins && calBins.bins.length > 0 && (
        <article className="cl-card p-5 lg:p-6 bg-white">
          <h2 className="text-[16px] font-bold text-[#111613]">
            Empirical Calibration Bins — {calBins.model_label} ({isVal ? "Validation" : "Test — Historical"})
          </h2>
          <p className="text-[11.5px] text-[#89938D] mt-0.5 mb-3">
            Loaded live from <span className="font-mono">/api/model/calibration-bins</span> · {calBins.bins.length} bins · Same configuration &amp; split as the curves above (N={calBins.sample_size?.toLocaleString() ?? "46,127"}).
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[#EEF2EE] text-[11px] font-semibold text-[#555E57]">
                  <th className="py-2 px-2.5">Bin</th>
                  <th className="py-2 px-2.5 text-right">Mean Predicted</th>
                  <th className="py-2 px-2.5 text-right">Observed Rate</th>
                  <th className="py-2 px-2.5 text-right">Abs. Gap</th>
                  <th className="py-2 px-2.5 text-right">Applicants</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F4F2]">
                {calBins.bins.map((b) => (
                  <tr key={b.bin_index} className="hover:bg-[#F8FAF8]">
                    <td className="py-1.5 px-2.5 font-semibold text-[#111613]">#{b.bin_index + 1}</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{(b.mean_predicted * 100).toFixed(2)}%</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{(b.observed_rate * 100).toFixed(2)}%</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums text-[#555E57]">{(b.abs_gap * 100).toFixed(2)}%</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{b.count.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </div>
  );
}
