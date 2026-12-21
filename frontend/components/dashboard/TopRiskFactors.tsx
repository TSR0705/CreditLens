import { Layers } from "lucide-react";
import type { RiskFactorData } from "@/types";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

const BAR_COLORS = ["#10543A", "#1B6E4C", "#248B5E", "#3EB17C", "#6EE7B7"];

function signLabel(f: RiskFactorData): string {
  if (f.direction === "categorical") return `±${f.mean_abs_shap.toFixed(3)}`;
  const sign = f.direction === "increase" || f.mean_shap > 0 ? "+" : "-";
  return `${sign}${f.mean_abs_shap.toFixed(3)}`;
}

export function TopRiskFactors({
  factors,
  context,
}: {
  factors?: RiskFactorData[];
  context?: { sample_size: number; partition: string };
}) {
  const displayFactors = factors ?? [];
  const max =
    displayFactors.length > 0
      ? Math.max(...displayFactors.map((f) => f.mean_abs_shap), 0.01) * 1.05
      : 1;

  return (
    <Card
      className="flex flex-col h-full"
      title={context ? `Global SHAP sample: N=${context.sample_size.toLocaleString()} (${context.partition})` : undefined}
    >
      <CardHeader className="items-center">
        <CardTitle
          icon={<Layers />}
          subtitle={
            context
              ? `Global mean |SHAP| · N=${context.sample_size.toLocaleString()} (${context.partition})`
              : "Global TreeSHAP importance"
          }
        >
          Top Risk Factors
        </CardTitle>
      </CardHeader>
      {displayFactors.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8 text-center text-xs text-ink-muted">
          Global SHAP importance data is currently unavailable from the backend artifact.
        </div>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {displayFactors.map((f, i) => (
            <li key={f.feature} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3">
              <span className="text-[12.5px] font-semibold text-[#111613] truncate" title={f.feature}>
                {f.display_name}
              </span>
              <div className="h-3 rounded-full bg-[#EEF2EF] overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-500 shadow-2xs"
                  style={{
                    width: `${Math.min(100, (f.mean_abs_shap / max) * 100)}%`,
                    backgroundColor: BAR_COLORS[i % BAR_COLORS.length],
                  }}
                />
              </div>
              <span className="text-[12px] font-bold text-[#111613] tabular-nums w-14 text-right">
                {signLabel(f)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
