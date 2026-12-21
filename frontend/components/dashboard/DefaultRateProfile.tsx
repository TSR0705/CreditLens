"use client";

import { useState } from "react";
import { ChevronDown, TrendingUp } from "lucide-react";
import type { Data, Layout } from "plotly.js";
import { ApiError, fetchDefaultRateProfile } from "@/lib/api";
import type { DefaultRateProfileData, ProfileDimension } from "@/types";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PlotlyChart } from "@/components/charts/PlotlyChart";
import { formatInt } from "@/lib/format";

interface Props {
  initial: DefaultRateProfileData;
  dimensions: { key: string; label: string }[];
}

export function DefaultRateProfile({ initial, dimensions }: Props) {
  const initialDim = (initial?.dimension as ProfileDimension) || "age";
  const [mode, setMode] = useState<ProfileDimension>(initialDim);
  const [profile, setProfile] = useState<DefaultRateProfileData>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function select(choice: ProfileDimension) {
    if (choice === mode) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDefaultRateProfile(choice);
      setProfile(data);
      setMode(choice);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load profile");
    } finally {
      setLoading(false);
    }
  }

  const bands = profile?.bands ?? [];
  const hasBands = bands.length > 0;
  const x = bands.map((b) => b.band);
  const y = bands.map((b) => b.default_rate);
  const peakVal = hasBands ? Math.max(...y) : 0;
  const peakIdx = hasBands ? y.indexOf(peakVal) : -1;
  const yMax = Math.max(15, Math.ceil((peakVal + 2) / 5) * 5);

  const data: Data[] = hasBands
    ? [
        {
          type: "scatter",
          mode: "lines+markers",
          x,
          y,
          line: { color: "#158444", width: 2.4, shape: "spline", smoothing: 0.6 },
          marker: { color: "#158444", size: 6, line: { color: "#ffffff", width: 1.5 } },
          fill: "tozeroy",
          fillcolor: "rgba(21, 132, 68, 0.12)",
          customdata: bands.map((b) => [formatInt(b.applicants), formatInt(b.defaults)]),
          hovertemplate:
            "<b>%{x}</b><br>Default rate: %{y:.2f}%<br>Applicants: %{customdata[0]}<br>Defaults: %{customdata[1]}<extra></extra>",
          name: "Default rate",
        },
        {
          type: "scatter",
          mode: "lines",
          x: [x[0], x[x.length - 1]],
          y: [profile.overall_default_rate, profile.overall_default_rate],
          line: { color: "#89938D", width: 1.2, dash: "dot" },
          hovertemplate: `Dataset mean: ${profile.overall_default_rate.toFixed(2)}%<extra></extra>`,
          name: "Overall mean",
        },
      ]
    : [];

  const layout: Partial<Layout> = {
    margin: { l: 46, r: 28, t: 30, b: 52 },
    showlegend: false,
    xaxis: {
      title: { text: profile.axis_title, font: { size: 10.5, color: "#555E57" }, standoff: 8 },
      tickfont: { size: 10, color: "#555E57" },
      automargin: true,
      showgrid: false,
      zeroline: false,
      fixedrange: true,
    },
    yaxis: {
      title: { text: "Default Rate", font: { size: 10.5, color: "#555E57" } },
      range: [0, yMax],
      ticksuffix: "%",
      tickfont: { size: 10, color: "#89938D" },
      gridcolor: "#EEF1EE",
      zeroline: false,
      fixedrange: true,
    },
    hoverlabel: { bgcolor: "#111613", bordercolor: "#111613", font: { color: "#ffffff", size: 11 } },
    annotations:
      peakIdx >= 0
        ? [
            {
              x: x[peakIdx],
              y: y[peakIdx],
              text: `Peak: ${y[peakIdx].toFixed(1)}%`,
              showarrow: true,
              arrowhead: 0,
              arrowcolor: "#E02424",
              ax: 0,
              ay: -24,
              font: { color: "#E02424", size: 10.5, family: "inherit" },
              bgcolor: "#FDE8E8",
              bordercolor: "#F5C2C2",
              borderpad: 3,
            },
          ]
        : [],
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle
          icon={<TrendingUp />}
          subtitle={`Rate by ${profile.label.toLowerCase()} (no calendar dates)`}
        >
          Default Rate Profile
        </CardTitle>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="pill"
              size="sm"
              className="h-8 px-3 gap-1.5"
              aria-label="Choose profile dimension"
              disabled={loading}
            >
              {profile.label} <ChevronDown className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {dimensions.map((d) => (
              <DropdownMenuItem key={d.key} onSelect={() => select(d.key as ProfileDimension)}>
                {d.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <div className={`mt-2 flex-1 min-h-[200px] ${loading ? "opacity-60" : ""}`}>
        {hasBands ? (
          <PlotlyChart data={data} layout={layout} className="w-full h-[200px]" />
        ) : (
          <div className="flex items-center justify-center h-[200px] text-xs text-ink-muted">
            No observed band profile data is available for this dimension.
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 mt-1 text-[10.5px] text-[#89938D]">
        <span>Source: {profile.source}</span>
        {hasBands && <span>Mean: {profile.overall_default_rate.toFixed(2)}% (dotted line)</span>}
      </div>
      {error && <p className="text-[11px] text-danger mt-1">{error}</p>}
    </Card>
  );
}
