"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink, History, Info, Loader2, RotateCcw } from "lucide-react";
import { ApiError, fetchPredictionHistory } from "@/lib/api";
import type { PredictionHistoryData } from "@/types";

const PAGE_SIZE = 25;

const TYPE_META: Record<string, { label: string; badgeClass: string; desc: string }> = {
  GENUINE_MODEL: {
    label: "Genuine Model",
    badgeClass: "bg-[#E0F9E6] text-[#158444] border-[#B6EAC4]",
    desc: "256-feature frozen XGBoost + Phase 11 OOF isotonic calibrator.",
  },
  ILLUSTRATIVE_ESTIMATE: {
    label: "Illustrative Heuristic",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    desc: "6-input non-calibrated heuristic estimate (not XGBoost inference).",
  },
  SEEDED_SAMPLE: {
    label: "Seeded Sample",
    badgeClass: "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]",
    desc: "Legacy seeded demonstration record (not a live user prediction).",
  },
};

function formatUtc(ts: string): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export default function PredictionHistoryPage() {
  const [data, setData] = useState<PredictionHistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [riskFilter, setRiskFilter] = useState<string>("ALL");
  const [searchId, setSearchId] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchPredictionHistory({
      inference_type: typeFilter === "ALL" ? undefined : typeFilter,
      risk_tier: riskFilter === "ALL" ? undefined : riskFilter,
      q: appliedSearch.trim() || undefined,
      limit: PAGE_SIZE,
      offset,
    })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load prediction history.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [typeFilter, riskFilter, appliedSearch, offset]);

  function handleApplyFilter(fn: () => void) {
    setLoading(true);
    setOffset(0);
    fn();
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleApplyFilter(() => setAppliedSearch(searchId));
  }

  function resetFilters() {
    setLoading(true);
    setTypeFilter("ALL");
    setRiskFilter("ALL");
    setSearchId("");
    setAppliedSearch("");
    setOffset(0);
  }

  const totalCount = data?.total ?? 0;
  const filteredCount = data?.filtered_count ?? 0;
  const counts = data?.counts_by_type ?? {};
  const pageStart = filteredCount === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(filteredCount, offset + (data?.items.length ?? 0));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Prediction History &amp; Audit Trail
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Paginated log of recorded inference events with strict provenance separation across genuine, heuristic, and seeded entries.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#158444] text-[11px] font-semibold self-start">
          <History className="w-3.5 h-3.5" />
          {totalCount.toLocaleString()} Logged Events
        </span>
      </div>

      {/* Provenance Notice */}
      <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-3 text-[11.5px] text-[#854D0E] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-0.5 leading-relaxed">
          <p>
            <strong>Strict Provenance Separation:</strong> Only entries tagged <strong>Genuine Model</strong> represent full 256-feature frozen
            XGBoost + Phase 11 OOF calibrated inference. <strong>Illustrative Heuristic</strong> (6-input) and <strong>Seeded Sample</strong> records
            are preserved verbatim for auditability and are never relabelled as genuine model predictions.
          </p>
          <p className="text-[#92400E]/90">
            <strong>Ephemeral Log Note:</strong> Entries are appended to <span className="font-mono">{data?.source ?? "artifacts/predictions/prediction_log.jsonl"}</span> (local JSONL file; not durable in ephemeral serverless deployments).
            {data && data.malformed_lines_skipped > 0
              ? ` Skipped ${data.malformed_lines_skipped} malformed line(s).`
              : " 0 malformed lines skipped."}
          </p>
        </div>
      </div>

      {/* Provenance Breakdown KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Total Events</p>
          <p className="text-[24px] font-extrabold text-[#111613] tabular-nums mt-1 leading-none">
            {totalCount.toLocaleString()}
          </p>
          <p className="text-[10.5px] text-[#555E57] mt-1.5">All provenance types preserved</p>
        </div>
        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Genuine Model (256-feat)</p>
          <p className="text-[24px] font-extrabold text-[#158444] tabular-nums mt-1 leading-none">
            {(counts.GENUINE_MODEL ?? 0).toLocaleString()}
          </p>
          <p className="text-[10.5px] text-[#555E57] mt-1.5">XGBoost + OOF isotonic</p>
        </div>
        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Illustrative Heuristic</p>
          <p className="text-[24px] font-extrabold text-[#B45309] tabular-nums mt-1 leading-none">
            {(counts.ILLUSTRATIVE_ESTIMATE ?? 0).toLocaleString()}
          </p>
          <p className="text-[10.5px] text-[#555E57] mt-1.5">Non-calibrated 6-input form</p>
        </div>
        <div className="cl-card p-4 bg-white">
          <p className="text-[11px] font-medium text-[#89938D]">Seeded Sample</p>
          <p className="text-[24px] font-extrabold text-[#475569] tabular-nums mt-1 leading-none">
            {(counts.SEEDED_SAMPLE ?? 0).toLocaleString()}
          </p>
          <p className="text-[10.5px] text-[#555E57] mt-1.5">Legacy demo rows (read-only)</p>
        </div>
      </div>

      {/* Filters & Table */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold text-[#111613]">
              Logged Prediction Events ({filteredCount.toLocaleString()} matching)
            </h2>
            <p className="text-[11.5px] text-[#89938D]">
              Showing {pageStart}–{pageEnd} of {filteredCount.toLocaleString()} (newest first). Duplicate applicant IDs appear as separate events.
            </p>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#D5DDD7] hover:bg-[#F4F7F4] text-[11px] font-semibold text-[#555E57] self-start cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <form onSubmit={handleSearchSubmit} className="flex gap-1.5 lg:col-span-2">
            <input
              type="text"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Filter by applicant ID (e.g., APP-380519 or 380519)…"
              aria-label="Filter by applicant ID"
              className="flex-1 min-w-0 px-3 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#158444]/30"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-[#158444] hover:bg-[#106B37] text-white text-[11.5px] font-semibold cursor-pointer shrink-0"
            >
              Apply
            </button>
          </form>

          <select
            value={typeFilter}
            onChange={(e) => handleApplyFilter(() => setTypeFilter(e.target.value))}
            aria-label="Filter by provenance type"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613]"
          >
            <option value="ALL">All Provenance Types</option>
            <option value="GENUINE_MODEL">Genuine Model Only ({counts.GENUINE_MODEL ?? 0})</option>
            <option value="ILLUSTRATIVE_ESTIMATE">Illustrative Heuristic ({counts.ILLUSTRATIVE_ESTIMATE ?? 0})</option>
            <option value="SEEDED_SAMPLE">Seeded Sample ({counts.SEEDED_SAMPLE ?? 0})</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => handleApplyFilter(() => setRiskFilter(e.target.value))}
            aria-label="Filter by risk tier"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613]"
          >
            <option value="ALL">All Risk Bands</option>
            <option value="Low Risk">Low Risk</option>
            <option value="Medium Risk">Medium Risk</option>
            <option value="High Risk">High Risk</option>
          </select>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#EEF2EE]">
          <table className="w-full text-left border-collapse text-[12px] min-w-[860px]">
            <thead>
              <tr className="bg-[#F8FAF8] border-b border-[#E5EAE6] text-[10.5px] font-semibold text-[#555E57] uppercase tracking-wide">
                <th className="py-2.5 px-3">Applicant ID</th>
                <th className="py-2.5 px-2.5">Provenance</th>
                <th className="py-2.5 px-2.5 text-right">Prob.</th>
                <th className="py-2.5 px-2.5">Risk Tier</th>
                <th className="py-2.5 px-2.5">Model Version / Source</th>
                <th className="py-2.5 px-2.5">Timestamp (UTC)</th>
                <th className="py-2.5 px-3 text-right">Explain</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EE]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#555E57]">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#158444]" />
                    Loading prediction history…
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#89938D]">
                    No logged prediction events match the current filters.
                  </td>
                </tr>
              ) : (
                data.items.map((item, idx) => {
                  const meta = TYPE_META[item.inference_type ?? ""] ?? {
                    label: item.inference_type ?? "Unknown",
                    badgeClass: "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]",
                    desc: "",
                  };
                  const canExplain = item.inference_type === "GENUINE_MODEL" && item.sk_id_curr != null;
                  const isHigh = item.risk_tier.toLowerCase().includes("high");
                  const isMed = item.risk_tier.toLowerCase().includes("medium");
                  return (
                    <tr key={`${item.applicant_id}-${item.scored_at}-${idx}`} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#111613] whitespace-nowrap">
                        {item.applicant_id}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <span
                          title={meta.desc}
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-right tabular-nums font-bold text-[#111613]">
                        {item.probability_percent}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                            isHigh
                              ? "bg-[#FEF2F2] text-[#B91C1C]"
                              : isMed
                              ? "bg-[#FEF3C7] text-[#92400E]"
                              : "bg-[#EAF5EE] text-[#158444]"
                          }`}
                        >
                          {item.risk_tier}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-[11px] text-[#555E57]">
                        <div>{item.model_version ?? "—"}</div>
                        <div className="text-[10px] text-[#89938D] font-mono">src: {item.source ?? "—"}</div>
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-[10.5px] text-[#555E57] whitespace-nowrap">
                        {formatUtc(item.scored_at)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {canExplain ? (
                          <Link
                            href={`/understand-results?id=${item.sk_id_curr}`}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#158444] hover:underline"
                          >
                            SHAP
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-[10.5px] text-[#89938D]" title="No genuine TreeSHAP available for non-model rows">
                            N/A
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between gap-2 pt-1 text-[11.5px] text-[#555E57]">
          <span className="tabular-nums">
            Page {Math.floor(offset / PAGE_SIZE) + 1} of {Math.max(1, Math.ceil(filteredCount / PAGE_SIZE))}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={offset === 0 || loading}
              onClick={() => {
                setLoading(true);
                setOffset((o) => Math.max(0, o - PAGE_SIZE));
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D5DDD7] bg-white hover:bg-[#F4F7F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={offset + PAGE_SIZE >= filteredCount || loading}
              onClick={() => {
                setLoading(true);
                setOffset((o) => o + PAGE_SIZE);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D5DDD7] bg-white hover:bg-[#F4F7F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
