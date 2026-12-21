"use client";

import React from "react";
import { BarChart3, CircleDot, Layers, Target, TrendingDown } from "lucide-react";

export interface MetricItem {
  name: string;
  value: string;
  subtext: string;
  icon: React.ElementType;
}

export function MetricCardsRow({ metrics }: { metrics: MetricItem[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {metrics.map((m) => {
        const Icon = m.icon;
        return (
          <div
            key={m.name}
            className="cl-card p-4 sm:p-5 flex flex-col justify-between bg-white hover:border-[#D5DDD7] transition-all"
          >
            <div className="flex items-center gap-2 mb-2">
              <Icon className="w-5 h-5 text-[#158444] stroke-[2.2] shrink-0" />
              <span className="text-[12px] font-semibold text-[#111613] truncate">
                {m.name}
              </span>
            </div>
            <p className="text-[22px] sm:text-[25px] font-extrabold text-[#111613] tracking-tight tabular-nums leading-tight">
              {m.value}
            </p>
            <p className="text-[11px] font-medium text-[#89938D] mt-1 leading-snug">
              {m.subtext}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export const METRIC_ICONS = {
  roc: Target,
  pr: BarChart3,
  brier: Layers,
  ece: CircleDot,
  logloss: TrendingDown,
};
