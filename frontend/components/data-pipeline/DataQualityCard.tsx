"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import type { PipelineMetricsData } from "@/types";

export function DataQualityCard({ metrics }: { metrics: PipelineMetricsData | null }) {
  const qualityItems = metrics
    ? [
        {
          label: "Bronze Ingestion Audit",
          value: metrics.bronze_all_passed ? `${metrics.bronze_tables_count}/${metrics.bronze_tables_count} PASS` : "CHECK LOGS",
          note: `${metrics.bronze_total_rows.toLocaleString()} rows validated`,
        },
        {
          label: "Silver Cleaning Audit",
          value: metrics.silver_all_passed ? `${metrics.silver_tables_cleaned}/${metrics.bronze_tables_count} PASS` : "CHECK LOGS",
          note: `${metrics.silver_transformations_count} sentinel/XNA cleaning rules`,
        },
        {
          label: "Gold Join Integrity",
          value: metrics.gold_zero_row_explosion ? "0 row explosion" : "Row delta detected",
          note: `Across all ${metrics.gold_joins.length} left joins`,
        },
        {
          label: "Spark Execution Mode",
          value: metrics.spark_execution.master,
          note: metrics.spark_execution.execution_note,
        },
      ]
    : [];

  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        <div className="flex items-start gap-3 mb-4">
          <ShieldCheck className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-[17px] font-bold text-[#111613] leading-snug">
              Data Quality &amp; Cleaning
            </h2>
            <p className="text-[11.5px] text-[#89938D] mt-0.5">
              Verified Bronze, Silver &amp; Gold pipeline checks.
            </p>
          </div>
        </div>

        {qualityItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#89938D]">No quality metrics loaded.</div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {qualityItems.map((item) => (
              <div key={item.label} className="rounded-xl bg-[#F8FAF8] border border-[#EEF2EE] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[#555E57]">{item.label}</span>
                  <span className="text-[12px] font-bold text-[#158444] tabular-nums">{item.value}</span>
                </div>
                <p className="text-[10.5px] text-[#89938D] mt-1">{item.note}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
