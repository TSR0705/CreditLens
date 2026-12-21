"use client";

import React from "react";
import { Database, Layers, Users, Zap } from "lucide-react";
import type { FeatureDictionaryData, PipelineMetricsData } from "@/types";

interface Props {
  metrics: PipelineMetricsData | null;
  dictionary: FeatureDictionaryData | null;
}

export function PipelineKpiRow({ metrics, dictionary }: Props) {
  const numCount = dictionary?.data_type_counts?.numeric;
  const catCount = dictionary?.data_type_counts?.categorical;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      <article className="cl-card p-5 bg-white flex items-center gap-4">
        <span className="w-11 h-11 rounded-xl bg-[#E0F9E6] text-[#158444] flex items-center justify-center shrink-0">
          <Users className="w-5 h-5 stroke-[2.2]" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Total Bronze Rows</p>
          <p className="text-[22px] sm:text-[24px] font-extrabold text-[#111613] tracking-tight tabular-nums mt-1 leading-tight">
            {metrics ? metrics.bronze_total_rows.toLocaleString() : "—"}
          </p>
          <p className="text-[11px] font-medium text-[#158444] mt-0.5 truncate">
            {metrics ? `${metrics.bronze_tables_count} relational tables` : "Loading…"}
          </p>
        </div>
      </article>

      <article className="cl-card p-5 bg-white flex items-center gap-4">
        <span className="w-11 h-11 rounded-xl bg-[#E0F9E6] text-[#158444] flex items-center justify-center shrink-0">
          <Layers className="w-5 h-5 stroke-[2.2]" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Model Features</p>
          <p className="text-[22px] sm:text-[24px] font-extrabold text-[#111613] tracking-tight tabular-nums mt-1 leading-tight">
            {dictionary ? dictionary.total_features : "—"}
          </p>
          <p className="text-[11px] font-medium text-[#89938D] mt-0.5 truncate">
            {numCount != null && catCount != null
              ? `${numCount} numeric + ${catCount} categorical`
              : "Loading…"}
          </p>
        </div>
      </article>

      <article className="cl-card p-5 bg-white flex items-center gap-4">
        <span className="w-11 h-11 rounded-xl bg-[#E0F9E6] text-[#158444] flex items-center justify-center shrink-0">
          <Database className="w-5 h-5 stroke-[2.2]" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Bronze / Silver Size</p>
          <p className="text-[20px] sm:text-[22px] font-extrabold text-[#111613] tracking-tight tabular-nums mt-1 leading-tight">
            {metrics ? `${metrics.bronze_total_size_mb.toFixed(0)} / ${metrics.silver_total_size_mb.toFixed(0)} MB` : "—"}
          </p>
          <p className="text-[11px] font-medium text-[#89938D] mt-0.5 truncate">
            {metrics ? `Parquet · ${metrics.silver_runtime_seconds.toFixed(1)}s Silver run` : "Loading…"}
          </p>
        </div>
      </article>

      <article className="cl-card p-5 bg-white flex items-center gap-4">
        <span className="w-11 h-11 rounded-xl bg-[#E0F9E6] text-[#158444] flex items-center justify-center shrink-0">
          <Zap className="w-5 h-5 stroke-[2.2]" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#555E57] leading-none">Processing Engine</p>
          <p className="text-[20px] sm:text-[22px] font-extrabold text-[#111613] tracking-tight truncate mt-1 leading-tight">
            {metrics ? `Spark ${metrics.spark_execution.master}` : "—"}
          </p>
          <p className="text-[11px] font-medium text-[#89938D] mt-0.5 truncate">
            {metrics ? `Local driver (${metrics.spark_execution.driver_memory})` : "Loading…"}
          </p>
        </div>
      </article>
    </div>
  );
}
