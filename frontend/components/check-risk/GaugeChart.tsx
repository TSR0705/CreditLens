"use client";

import React from "react";

interface GaugeProps {
  percentage: number;
}

export function GaugeChart({ percentage }: GaugeProps) {
  // Semicircle geometry:
  // Center (115, 95), Radius: 80, StrokeWidth: 14
  // Semicircle arc starts at left (35, 95) and ends at right (195, 95)
  const r = 86;
  const cx = 120;
  const cy = 100;
  const arcLength = Math.PI * r; // ~270.18

  // Scale: 14.2% maps to ~44% of the semicircle arc (around 11 o'clock)
  const maxScale = 32.0;
  const clampedPct = Math.max(0, Math.min(100, percentage));
  // Ensure that even for small non-zero values (like 2.7%), a graceful visible arc curve is shown
  const rawFraction = clampedPct / maxScale;
  const fillFraction = clampedPct > 0 ? Math.min(1.0, Math.max(0.08, rawFraction)) : 0;
  const strokeDashoffset = arcLength * (1 - fillFraction);

  const isHigh = clampedPct >= 25;
  const isMedium = clampedPct >= 9 && clampedPct < 25;
  const gradId = isHigh ? "gaugeGradHigh" : isMedium ? "gaugeGradMed" : "gaugeGradLow";
  const stops = isHigh
    ? ["#991B1B", "#DC2626", "#F87171"]
    : isMedium
    ? ["#B45309", "#D97706", "#FBBF24"]
    : ["#10543A", "#158444", "#34D399"];

  return (
    <div className="flex flex-col items-center justify-center select-none w-full">
      <div className="w-[240px] h-[132px] relative flex items-center justify-center">
        <svg viewBox="0 0 240 132" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={stops[0]} />
              <stop offset="55%" stopColor={stops[1]} />
              <stop offset="100%" stopColor={stops[2]} />
            </linearGradient>
          </defs>

          {/* Background track (Semicircle) */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="#EEF2EE"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Active meter track */}
          {clampedPct > 0 && (
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${arcLength}`}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700 ease-out"
            />
          )}

          {/* Value text: centered comfortably inside arch */}
          <text
            x={cx}
            y={cy - 20}
            textAnchor="middle"
            className="text-[34px] font-black fill-[#111613] tracking-tight select-none"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {percentage.toFixed(1)}%
          </text>

          {/* Caption text: cleanly below value with generous clearance from arc ends */}
          <text
            x={cx}
            y={cy + 14}
            textAnchor="middle"
            className="text-[11px] font-medium fill-[#6B766F] select-none"
          >
            Estimated Default Probability
          </text>
        </svg>
      </div>
    </div>
  );
}
