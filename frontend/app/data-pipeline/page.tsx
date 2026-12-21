"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { PipelineKpiRow } from "@/components/data-pipeline/PipelineKpiRow";
import { PipelineFlowCard } from "@/components/data-pipeline/PipelineFlowCard";
import { DatasetOverviewCard } from "@/components/data-pipeline/DatasetOverviewCard";
import { DataQualityCard } from "@/components/data-pipeline/DataQualityCard";
import { FeatureCategoriesCard } from "@/components/data-pipeline/FeatureCategoriesCard";
import { ApiError, fetchFeatureDictionary, fetchPipelineMetrics } from "@/lib/api";
import type { FeatureDictionaryData, PipelineMetricsData } from "@/types";

export default function DataPipelinePage() {
  const [metrics, setMetrics] = useState<PipelineMetricsData | null>(null);
  const [dictionary, setDictionary] = useState<FeatureDictionaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchPipelineMetrics(), fetchFeatureDictionary({ limit: 1 })])
      .then(([m, d]) => {
        if (cancelled) return;
        setMetrics(m);
        setDictionary(d);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load pipeline metrics.");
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
            Data &amp; Pipeline
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Live Bronze, Silver, and Gold pipeline metrics from verified Spark local[*] execution artifacts.
          </p>
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#555E57]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#158444]" /> Loading artifacts…
          </span>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error}
        </div>
      )}

      <PipelineKpiRow metrics={metrics} dictionary={dictionary} />
      <PipelineFlowCard />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        <DatasetOverviewCard metrics={metrics} dictionary={dictionary} />
        <DataQualityCard metrics={metrics} />
        <FeatureCategoriesCard dictionary={dictionary} />
      </div>

      {/* Live Bronze Table Breakdown */}
      {metrics && metrics.bronze_tables.length > 0 && (
        <article className="cl-card p-5 lg:p-6 bg-white">
          <h2 className="text-[16px] font-bold text-[#111613]">Bronze Table Ingestion Summary</h2>
          <p className="text-[11.5px] text-[#89938D] mt-0.5 mb-3">
            Source: <span className="font-mono">reports/bronze/ingestion_summary.json</span> · {metrics.bronze_total_rows.toLocaleString()} total rows · {metrics.bronze_runtime_seconds.toFixed(2)}s runtime
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[#EEF2EE] text-[11px] font-semibold text-[#555E57]">
                  <th className="py-2 px-2.5">Table</th>
                  <th className="py-2 px-2.5 text-right">Rows</th>
                  <th className="py-2 px-2.5 text-right">Columns</th>
                  <th className="py-2 px-2.5 text-right">Bronze Size (MB)</th>
                  <th className="py-2 px-2.5 text-right">Duration (s)</th>
                  <th className="py-2 px-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F4F2]">
                {metrics.bronze_tables.map((t) => (
                  <tr key={t.table} className="hover:bg-[#F8FAF8]">
                    <td className="py-2 px-2.5 font-mono text-[11.5px] font-semibold text-[#111613]">{t.table}</td>
                    <td className="py-2 px-2.5 text-right tabular-nums">{t.bronze_rows.toLocaleString()}</td>
                    <td className="py-2 px-2.5 text-right tabular-nums">{t.bronze_columns}</td>
                    <td className="py-2 px-2.5 text-right tabular-nums">{t.bronze_size_mb.toFixed(2)}</td>
                    <td className="py-2 px-2.5 text-right tabular-nums">{t.duration_seconds.toFixed(2)}</td>
                    <td className="py-2 px-2.5 text-center">
                      <span className="inline-flex px-2 py-0.5 rounded-full bg-[#E0F9E6] text-[#158444] text-[10.5px] font-semibold">
                        {t.status}
                      </span>
                    </td>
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
