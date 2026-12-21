"use client";

import React from "react";
import { Database } from "lucide-react";
import type { FeatureDictionaryData, PipelineMetricsData } from "@/types";

interface Props {
  metrics: PipelineMetricsData | null;
  dictionary: FeatureDictionaryData | null;
}

export function DatasetOverviewCard({ metrics, dictionary }: Props) {
  const trainJoin = metrics?.gold_joins.find((j) => j.spine === "application_train");
  const testJoin = metrics?.gold_joins.find((j) => j.spine === "application_test");
  const items = metrics
    ? [
        { label: "Source Tables", value: `${metrics.bronze_tables_count} relational CSV tables` },
        { label: "Bronze Total Rows", value: metrics.bronze_total_rows.toLocaleString() },
        { label: "Bronze Parquet / Time", value: `${metrics.bronze_total_size_mb.toFixed(2)} MB / ${metrics.bronze_runtime_seconds.toFixed(2)}s` },
        { label: "Silver Parquet / Time", value: `${metrics.silver_total_size_mb.toFixed(2)} MB / ${metrics.silver_runtime_seconds.toFixed(1)}s` },
        { label: "Gold Train Spine", value: trainJoin ? `${trainJoin.output_rows.toLocaleString()} rows` : "Unavailable" },
        { label: "Gold Test Spine", value: testJoin ? `${testJoin.output_rows.toLocaleString()} rows` : "Unavailable" },
        {
          label: "Model Features",
          value: dictionary
            ? `${dictionary.total_features} (${dictionary.data_type_counts?.numeric ?? 0} num, ${dictionary.data_type_counts?.categorical ?? 0} cat)`
            : "Unavailable",
        },
        { label: "Spark Master", value: `${metrics.spark_execution.master} (single machine)` },
      ]
    : [];

  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        <div className="flex items-start gap-3 mb-4">
          <Database className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-[17px] font-bold text-[#111613] leading-snug">
              Dataset Overview
            </h2>
            <p className="text-[11.5px] text-[#89938D] mt-0.5">
              Live counts from <span className="font-mono">/api/data/pipeline-metrics</span>.
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#89938D]">No pipeline metadata loaded.</div>
        ) : (
          <div className="mt-3 divide-y divide-[#F2F4F2]">
            {items.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-2 py-2">
                <span className="text-[12px] font-medium text-[#555E57]">{item.label}</span>
                <span className="text-[12px] font-bold text-[#111613] tabular-nums text-right">{item.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
