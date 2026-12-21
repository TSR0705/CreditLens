"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Loader2 } from "lucide-react";
import { PredictionSummaryCard } from "@/components/understand-results/PredictionSummaryCard";
import { KeyTakeawaysCard } from "@/components/understand-results/KeyTakeawaysCard";
import { WhyThisPredictionCard } from "@/components/understand-results/WhyThisPredictionCard";
import { FeatureImpactChartCard } from "@/components/understand-results/FeatureImpactChartCard";
import { InSimpleTermsBanner } from "@/components/understand-results/InSimpleTermsBanner";
import { ApiError, scoreApplicant } from "@/lib/api";
import type { RiskFactorImpactData } from "@/types";

interface LoadedPrediction {
  applicant_id: string;
  sk_id_curr?: number | null;
  default_percentage?: number;
  probability?: number;
  risk_tier?: string;
  risk_category?: string;
  confidence?: string;
  model_used?: string;
  inference_type?: string;
  explanation_type?: string;
  disclaimer?: string | null;
  summary?: string;
  partition?: string;
  threshold_used?: number;
  decision?: string;
  risk_factors?: RiskFactorImpactData[];
}

function normalizeTier(raw?: string): { tier: string; category: string } {
  const upper = (raw || "").toUpperCase();
  if (upper === "LOW" || upper.includes("LOW")) return { tier: "Low Risk", category: "Low" };
  if (upper === "HIGH" || upper.includes("HIGH")) return { tier: "High Risk", category: "High" };
  return { tier: "Medium Risk", category: "Medium" };
}

function UnderstandResultsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const parsedId = idParam && /^\d+$/.test(idParam.trim()) ? Number(idParam.trim()) : null;

  const [lookupInput, setLookupInput] = useState(idParam ?? "");
  const [prediction, setPrediction] = useState<LoadedPrediction | null>(null);
  const [loadedForId, setLoadedForId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState<boolean>(parsedId !== null);

  function handleLookupSubmit(e: React.FormEvent) {
    e.preventDefault();
    const digits = lookupInput.replace(/[^0-9]/g, "");
    if (!digits) return;
    router.push(`/understand-results?id=${digits}`);
  }

  useEffect(() => {
    let cancelled = false;

    if (parsedId !== null) {
      scoreApplicant(parsedId)
        .then((scored) => {
          if (cancelled) return;
          setPrediction(scored);
          setLoadedForId(parsedId);
          setErrorMsg(null);
          if (typeof window !== "undefined") {
            sessionStorage.setItem("creditlens_current_prediction", JSON.stringify(scored));
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setLoadedForId(parsedId);
          setPrediction(null);
          setErrorMsg(
            err instanceof ApiError
              ? `Could not load applicant ${parsedId}: ${err.message}`
              : `Could not load applicant ${parsedId}.`,
          );
        });
      return () => {
        cancelled = true;
      };
    }

    // No ?id= param: read last session prediction if present (never invent a fake applicant)
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (typeof window !== "undefined") {
        try {
          const raw = sessionStorage.getItem("creditlens_current_prediction");
          setPrediction(raw ? (JSON.parse(raw) as LoadedPrediction) : null);
        } catch {
          setPrediction(null);
        }
      }
      setErrorMsg(null);
      setSessionChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [parsedId]);

  const loading = parsedId !== null ? loadedForId !== parsedId : !sessionChecked;

  if (loading) {
    return (
      <div className="cl-card p-10 bg-white flex items-center justify-center gap-3 text-sm text-[#555E57]">
        <Loader2 className="w-4 h-4 animate-spin text-[#158444]" />
        <span>Loading applicant APP-{parsedId} from the frozen 256-feature model…</span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
          Understand Results
        </h1>
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {errorMsg}
        </div>
        <Link href="/check-risk" className="text-xs font-semibold text-[#158444] hover:underline">
          ← Back to Check Loan Risk
        </Link>
      </div>
    );
  }

  if (!prediction) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Understand Results
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Inspect a genuine model prediction and local TreeSHAP explanation by applicant ID.
          </p>
        </div>
        <div className="cl-card p-8 bg-white text-center space-y-3">
          <div className="w-10 h-10 rounded-full bg-[#EAF5EE] text-[#158444] flex items-center justify-center mx-auto">
            <Search className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-[#111613]">No applicant selected</h2>
          <p className="text-xs text-[#555E57] max-w-md mx-auto leading-relaxed">
            Search an applicant ID in the top bar (⌘K), pick a genuine prediction from Recent Predictions, or open an example frozen test-split applicant to view exact TreeSHAP attributions.
          </p>
          <form onSubmit={handleLookupSubmit} className="flex items-center justify-center gap-2 pt-1 max-w-sm mx-auto">
            <input
              type="text"
              inputMode="numeric"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Enter SK_ID_CURR (e.g. 100339)"
              aria-label="Enter applicant ID"
              className="flex-1 min-w-0 px-3.5 py-2 rounded-full border border-[#D5DDD7] bg-white text-xs text-[#111613] focus:outline-hidden focus:border-[#158444]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#158444] hover:bg-[#0E6030] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Inspect
            </button>
          </form>
          <div className="flex items-center justify-center gap-3 pt-1 flex-wrap">
            <Link
              href="/understand-results?id=100339"
              className="inline-flex items-center px-4 py-2 rounded-full bg-[#158444] text-white text-xs font-semibold hover:bg-[#0E6030] transition-colors"
            >
              Load Test Applicant APP-100339
            </Link>
            <Link
              href="/check-risk"
              className="inline-flex items-center px-4 py-2 rounded-full border border-[#D0D5DD] bg-white text-[#344054] text-xs font-semibold hover:bg-[#F9FAFB] transition-colors"
            >
              Open 6-Input Estimator
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { tier: riskTier, category: riskCategory } = normalizeTier(prediction.risk_tier);
  const applicantId = prediction.applicant_id;
  const percentage =
    typeof prediction.default_percentage === "number"
      ? prediction.default_percentage
      : typeof prediction.probability === "number"
      ? prediction.probability * 100
      : 0;
  const isGenuine = prediction.inference_type === "GENUINE_MODEL";
  const isTreeShap = prediction.explanation_type === "GENUINE_TREESHAP";
  const confidence = prediction.confidence ?? (isGenuine ? "High" : "Demonstration Only");
  const modelUsed =
    prediction.model_used ??
    (isGenuine ? "XGBoost (Calibrated - 256 Features)" : "Illustrative Heuristic Estimate");
  const inferenceType = prediction.inference_type ?? "ILLUSTRATIVE_HEURISTIC";
  const explanationType = prediction.explanation_type ?? "ILLUSTRATIVE_HEURISTIC_FACTORS";
  const disclaimer =
    prediction.disclaimer ??
    (isGenuine
      ? undefined
      : "This is an illustrative heuristic estimate based on 6 core input ratios for demonstration purposes only. It is NOT the research-validated 256-feature calibrated XGBoost prediction.");
  const summary =
    prediction.summary ??
    (isGenuine
      ? `Calibrated 256-feature XGBoost score for ${applicantId}${prediction.partition ? ` (${prediction.partition} partition)` : ""}: ${percentage.toFixed(1)}% default probability${prediction.threshold_used != null ? ` at threshold ${prediction.threshold_used.toFixed(2)}` : ""}${prediction.decision ? ` (${prediction.decision})` : ""}.`
      : `Illustrative heuristic estimate: ${percentage.toFixed(1)}% likelihood based on 6 input ratios (demonstration only).`);

  const factors: RiskFactorImpactData[] = Array.isArray(prediction.risk_factors)
    ? prediction.risk_factors
    : [];

  const chartData = factors.map((f) => {
    const val = f.direction === "+" ? f.impact : -f.impact;
    const parts = f.name.split(" ");
    return {
      name: parts[0],
      subName: parts.slice(1).join(" ") || undefined,
      value: val,
    };
  });

  const dynamicTakeaways = [
    {
      title: "Main Drivers",
      description:
        factors.length >= 2
          ? `Top ${isTreeShap ? "local TreeSHAP" : "heuristic ratio"} factors: ${factors[0].name} and ${factors[1].name}.`
          : "No local factor attribution vector is stored for this applicant ID.",
    },
    {
      title: "Risk Level",
      description: `Evaluated as ${riskTier.toLowerCase()} (${percentage.toFixed(1)}%).`,
    },
    {
      title: "Reliability & Calibration",
      description: isGenuine
        ? "Produced by the frozen 256-feature XGBoost model with the Phase 11 out-of-fold isotonic calibrator (validation ECE: 0.0042)."
        : "Uncalibrated illustrative heuristic estimate — NOT produced by the calibrated XGBoost model.",
    },
    {
      title: "Next Step",
      description: "Use this insight strictly as decision support alongside human underwriting review.",
    },
  ];

  const simpleTermsText = isTreeShap && factors.length >= 2
    ? `For ${applicantId}, ${factors[0].name} (${factors[0].direction === "+" ? "raises" : "lowers"} risk) and ${factors[1].name} (${factors[1].direction === "+" ? "raises" : "lowers"} risk) are the strongest local TreeSHAP contributions to the model's log-odds output. These are predictive attributions, not causal claims.`
    : isGenuine
    ? `${applicantId} was scored by the frozen 256-feature calibrated XGBoost model at ${percentage.toFixed(1)}%, though precomputed local TreeSHAP vectors are stored only for the frozen test split (N=46,127).`
    : `This 6-input heuristic result (${percentage.toFixed(1)}%) is for demonstration only and does not use the 256-feature XGBoost model or SHAP explanations.`;

  return (
    <div className="space-y-5">
      {/* Page Title & Inline Applicant Lookup */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Understand Results
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            {isGenuine
              ? `Genuine model score and ${isTreeShap ? "local TreeSHAP" : "provenance"} breakdown for ${applicantId}.`
              : "Detailed breakdown of an illustrative 6-input heuristic estimate."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <form onSubmit={handleLookupSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Switch ID (e.g. 100339)"
              aria-label="Lookup applicant ID"
              className="w-40 px-3 py-1.5 rounded-full border border-[#D5DDD7] bg-white text-[12px] text-[#111613] focus:outline-hidden focus:border-[#158444]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-full bg-[#158444] hover:bg-[#106B37] text-white text-[11.5px] font-semibold cursor-pointer"
            >
              Load
            </button>
          </form>
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${
              isGenuine ? "bg-[#E0F9E6] text-[#158444]" : "bg-[#FEF3C7] text-[#92400E]"
            }`}
          >
            {isGenuine
              ? isTreeShap
                ? "Genuine XGBoost · TreeSHAP"
                : "Genuine XGBoost · Score Only"
              : "Illustrative Heuristic (6 Inputs)"}
          </span>
        </div>
      </div>

      {/* Row 1: Prediction Summary (7 cols) + Key Takeaways (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <PredictionSummaryCard
            applicantId={applicantId}
            percentage={percentage}
            riskTier={riskTier}
            riskCategory={riskCategory}
            confidence={confidence}
            modelUsed={modelUsed}
            summary={summary}
            inferenceType={inferenceType}
            disclaimer={disclaimer}
          />
        </div>
        <div className="lg:col-span-5">
          <KeyTakeawaysCard items={dynamicTakeaways} />
        </div>
      </div>

      {/* Row 2: Why This Prediction? (5 cols) + Feature Impact Chart (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5">
          <WhyThisPredictionCard factors={factors} explanationType={explanationType} />
        </div>
        <div className="lg:col-span-7">
          <FeatureImpactChartCard data={chartData} explanationType={explanationType} />
        </div>
      </div>

      {/* Row 3: In Simple Terms Banner */}
      <InSimpleTermsBanner text={simpleTermsText} />
    </div>
  );
}

export default function UnderstandResultsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading results…</div>}>
      <UnderstandResultsContent />
    </Suspense>
  );
}
