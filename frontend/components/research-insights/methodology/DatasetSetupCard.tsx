"use client";

import React from "react";
import { Database } from "lucide-react";
import type { ProjectOverviewData } from "@/types";

export function DatasetSetupCard({ overview }: { overview: ProjectOverviewData | null }) {
  const items = [
    { label: "Dataset", value: "Home Credit Default Risk" },
    { label: "Labelled Spine", value: overview ? overview.total_applicants.toLocaleString() : "307,511" },
    { label: "Model Features", value: "256 (240 num + 16 cat)" },
    { label: "Train : Validation : Test", value: "70% : 15% : 15% (seed 42)" },
    { label: "Processing Framework", value: "Apache Spark local[*]" },
    { label: "Stack", value: "Python, PySpark, scikit-learn, XGBoost" },
  ];

  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        <div className="flex items-center gap-2.5 mb-4">
          <Database className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0" />
          <h2 className="text-[17px] font-bold text-[#111613]">Dataset &amp; Setup</h2>
        </div>

        <div className="divide-y divide-[#F2F4F2] mt-2">
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-2 py-2.5">
              <span className="text-[12px] font-medium text-[#555E57]">{item.label}</span>
              <span className="text-[12px] font-bold text-[#111613] tabular-nums text-right">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
