"use client";

import React from "react";
import { Layers } from "lucide-react";
import type { FeatureDictionaryData } from "@/types";

const BAR_COLORS = [
  "#10543A",
  "#1B6E4C",
  "#20865D",
  "#2F9E6E",
  "#48C774",
  "#6EE7B7",
  "#86EFAC",
  "#BBF7D0",
];

export function FeatureCategoriesCard({ dictionary }: { dictionary: FeatureDictionaryData | null }) {
  const entries = dictionary
    ? Object.entries(dictionary.family_counts).sort((a, b) => b[1] - a[1])
    : [];
  const total = dictionary?.total_features || 1;

  return (
    <article className="cl-card p-5 lg:p-6 flex flex-col justify-between h-full bg-white">
      <div>
        <div className="flex items-start gap-3 mb-4">
          <Layers className="w-6 h-6 text-[#158444] stroke-[2.2] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-[17px] font-bold text-[#111613] leading-snug">
              Feature Families {dictionary ? `(${dictionary.total_features} Total)` : ""}
            </h2>
            <p className="text-[11.5px] text-[#89938D] mt-0.5">
              Live reconciliation from <span className="font-mono">/api/data/dictionary</span>.
            </p>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#89938D]">No feature family counts loaded.</div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {entries.map(([name, count], idx) => {
              const pct = (count / total) * 100;
              return (
                <div
                  key={name}
                  className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-2.5"
                >
                  <span className="text-[11.5px] font-semibold text-[#111613] truncate">{name}</span>
                  <div className="h-2.5 rounded-full bg-[#EEF2EE] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, pct)}%`,
                        backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-[#111613] tabular-nums w-16 text-right">
                    {count} ({pct.toFixed(1)}%)
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}
