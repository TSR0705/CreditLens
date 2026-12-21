"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ApplicantDetailsForm } from "@/components/check-risk/ApplicantDetailsForm";
import { PredictionResultCard } from "@/components/check-risk/PredictionResultCard";
import { RiskFactorsCard } from "@/components/check-risk/RiskFactorsCard";
import { WhatDoesThisMeanCard } from "@/components/check-risk/WhatDoesThisMeanCard";
import { predictLoanRisk, fetchExampleApplicant, scoreApplicant, ApiError } from "@/lib/api";
import type { ApplicantScore, PredictRiskInput, PredictRiskResult } from "@/types";

const DEFAULT_DEMO_INPUT: PredictRiskInput = {
  age: 32,
  annual_income: 850000,
  employment_type: "Salaried",
  loan_amount: 1200000,
  loan_tenure_months: 60,
  existing_obligations: 18000,
};

const INITIAL_DEMO_RESULT: PredictRiskResult = {
  applicant_id: "DEMO-FORM",
  default_probability: 0.142,
  default_percentage: 14.2,
  risk_tier: "Medium Risk",
  risk_category: "Medium",
  confidence: "Demonstration Only",
  model_used: "Illustrative Heuristic Estimate",
  decision: "APPROVE",
  summary:
    "Default 6-input illustrative preview (not a genuine applicant ID or 256-feature XGBoost score). Search an applicant ID or enter details to calculate.",
  inference_type: "ILLUSTRATIVE_HEURISTIC",
  explanation_type: "ILLUSTRATIVE_HEURISTIC_FACTORS",
  disclaimer:
    "This is an illustrative heuristic estimate based on 6 core input ratios for demonstration purposes only. It is NOT the research-validated 256-feature calibrated XGBoost prediction and should not be used as a validated lending-risk probability.",
  risk_factors: [
    { name: "Loan Amount", impact: 0.076, direction: "+" },
    { name: "Age", impact: 0.041, direction: "+" },
    { name: "Annual Income", impact: 0.038, direction: "-" },
    { name: "Employment Type", impact: 0.026, direction: "-" },
    { name: "Loan Tenure", impact: 0.021, direction: "-" },
  ],
};

function mapScoreToResult(s: ApplicantScore): PredictRiskResult {
  const tierLabel =
    s.risk_tier === "LOW" ? "Low Risk" : s.risk_tier === "HIGH" ? "High Risk" : "Medium Risk";
  const category =
    s.risk_tier === "LOW" ? "Low" : s.risk_tier === "HIGH" ? "High" : "Medium";
  return {
    applicant_id: s.applicant_id,
    default_probability: s.default_probability,
    default_percentage: s.default_percentage,
    risk_tier: tierLabel,
    risk_category: category,
    confidence: s.confidence || "High",
    model_used: s.model_used || "XGBoost (Calibrated - 256 Features)",
    decision: s.decision,
    summary: `Calibrated 256-feature XGBoost score for ${s.applicant_id} (${s.partition} partition): ${s.default_percentage.toFixed(1)}% default probability at operating threshold ${s.threshold_used.toFixed(2)} (${s.decision}).`,
    inference_type: s.inference_type || "GENUINE_MODEL",
    explanation_type: s.explanation_type || "GENUINE_MODEL_NO_SHAP",
    disclaimer: s.disclaimer ?? undefined,
    risk_factors: s.risk_factors ?? [],
  };
}

function CheckRiskContent() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const parsedId = idParam && /^\d+$/.test(idParam.trim()) ? Number(idParam.trim()) : null;

  const [inputValues, setInputValues] = useState<PredictRiskInput>(DEFAULT_DEMO_INPUT);
  const [result, setResult] = useState<PredictRiskResult>(INITIAL_DEMO_RESULT);
  const [loadedApplicantId, setLoadedApplicantId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (parsedId === null) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const scored = await scoreApplicant(parsedId);
        if (cancelled) return;
        const mapped = mapScoreToResult(scored);
        setResult(mapped);
        setLoadedApplicantId(scored.sk_id_curr);
        if (typeof window !== "undefined") {
          sessionStorage.setItem("creditlens_current_prediction", JSON.stringify(scored));
        }
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof ApiError
            ? `Could not score applicant ${parsedId}: ${err.message}`
            : `Could not score applicant ${parsedId}.`;
        setErrorMsg(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [parsedId]);

  async function handleSubmit(values: PredictRiskInput) {
    setLoading(true);
    setErrorMsg(null);
    setLoadedApplicantId(null);
    try {
      const res = await predictLoanRisk(values);
      setResult(res);
      setInputValues(values);
      if (typeof window !== "undefined") {
        sessionStorage.setItem("creditlens_current_prediction", JSON.stringify(res));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to calculate estimate from backend.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadExample() {
    setLoading(true);
    setErrorMsg(null);
    setLoadedApplicantId(null);
    try {
      const example = await fetchExampleApplicant();
      setInputValues(example);
      const res = await predictLoanRisk(example);
      setResult(res);
      if (typeof window !== "undefined") {
        sessionStorage.setItem("creditlens_current_prediction", JSON.stringify(res));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load example input from API.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Title & Subtitle Area */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-ink tracking-tight">
            Check Loan Risk
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            {loadedApplicantId !== null
              ? `Showing genuine 256-feature calibrated XGBoost score for applicant APP-${loadedApplicantId}.`
              : "Use the 6-input illustrative estimator below, or search an applicant ID in the header (⌘K) to score with the frozen 256-feature XGBoost model."}
          </p>
        </div>
        {loadedApplicantId !== null && (
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E0F9E6] text-[#158444] text-[11.5px] font-semibold self-start">
            GENUINE_MODEL · APP-{loadedApplicantId}
          </span>
        )}
      </div>

      {idParam && parsedId === null && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
          Invalid applicant ID query parameter &ldquo;{idParam}&rdquo;. Provide a numeric SK_ID_CURR (e.g. ?id=100339).
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-red-500 hover:text-red-700 font-bold ml-3"
          >
            ×
          </button>
        </div>
      )}

      {/* 4-Card 2x2 Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Card 1: Applicant Details */}
        <ApplicantDetailsForm
          initialValues={inputValues}
          onSubmit={handleSubmit}
          onLoadExample={handleLoadExample}
          loading={loading}
        />

        {/* Card 2: Prediction Result */}
        <PredictionResultCard result={result} />

        {/* Card 3: Key Risk Factors */}
        <RiskFactorsCard
          factors={result.risk_factors}
          explanationType={result.explanation_type}
        />

        {/* Card 4: What Does This Mean? */}
        <WhatDoesThisMeanCard result={result} />
      </div>
    </div>
  );
}

export default function CheckRiskPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading risk checker…</div>}>
      <CheckRiskContent />
    </Suspense>
  );
}
