"use client";

import React, { useEffect, useState } from "react";
import { BookText, ChevronLeft, ChevronRight, Info, Loader2, RotateCcw, Search } from "lucide-react";
import { ApiError, fetchFeatureDictionary } from "@/lib/api";
import type { FeatureDictionaryData } from "@/types";

const PAGE_SIZE = 30;

export default function FeatureDictionaryPage() {
  const [data, setData] = useState<FeatureDictionaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [queryInput, setQueryInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [familyFilter, setFamilyFilter] = useState("ALL");
  const [tableFilter, setTableFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchFeatureDictionary({
      q: appliedQuery.trim() || undefined,
      feature_family: familyFilter === "ALL" ? undefined : familyFilter,
      source_table: tableFilter === "ALL" ? undefined : tableFilter,
      data_type: typeFilter === "ALL" ? undefined : typeFilter,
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
          setError(err instanceof ApiError ? err.message : "Could not load feature dictionary.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedQuery, familyFilter, tableFilter, typeFilter, offset]);

  function applyChange(fn: () => void) {
    setLoading(true);
    setOffset(0);
    fn();
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyChange(() => setAppliedQuery(queryInput));
  }

  function resetFilters() {
    setLoading(true);
    setQueryInput("");
    setAppliedQuery("");
    setFamilyFilter("ALL");
    setTableFilter("ALL");
    setTypeFilter("ALL");
    setOffset(0);
  }

  const totalFeatures = data?.total_features ?? 0;
  const filteredCount = data?.filtered_count ?? 0;
  const familyEntries = Object.entries(data?.family_counts ?? {}).sort((a, b) => b[1] - a[1]);
  const tableEntries = Object.entries(data?.source_table_counts ?? {}).sort((a, b) => b[1] - a[1]);
  const numericCount = data?.data_type_counts?.numeric ?? 0;
  const catCount = data?.data_type_counts?.categorical ?? 0;
  const curatedOnPage = data?.features.filter((f) => f.description_status === "curated").length ?? 0;
  const pageStart = filteredCount === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(filteredCount, offset + (data?.features.length ?? 0));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Feature Dictionary ({totalFeatures || 256} Features)
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Searchable catalog of every active input feature used by the frozen XGBoost model, including family, source table, and lineage status.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#158444] text-[11px] font-semibold self-start">
          <BookText className="w-3.5 h-3.5" />
          {numericCount} Numeric · {catCount} Categorical
        </span>
      </div>

      {/* Honest Documentation Status Notice */}
      <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-3 text-[11.5px] text-[#854D0E] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>No Invented Descriptions:</strong> Curated plain-language definitions are shown only where verified in{" "}
          <span className="font-mono">api/app/core/feature_labels.py</span>. Features without a curated business description are explicitly labelled{" "}
          <strong>Requires documentation</strong> rather than filled with guessed text.
        </p>
      </div>

      {/* Family Count Pills */}
      {familyEntries.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {familyEntries.map(([fam, cnt]) => {
            const active = familyFilter === fam;
            return (
              <button
                key={fam}
                type="button"
                onClick={() => applyChange(() => setFamilyFilter(active ? "ALL" : fam))}
                className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                  active ? "bg-[#EAF5EE] border-[#158444]" : "bg-white border-[#E5EAE6] hover:border-[#C6DFCD]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[#89938D]">{fam}</span>
                <span className="block text-[18px] font-extrabold text-[#111613] tabular-nums">{cnt}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Search, Filters & Dictionary Table */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold text-[#111613]">
              Active Model Schema ({filteredCount} matching)
            </h2>
            <p className="text-[11.5px] text-[#89938D]">
              Showing {pageStart}–{pageEnd} of {filteredCount} ({curatedOnPage} curated descriptions on this page).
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <form onSubmit={handleSearchSubmit} className="flex gap-1.5 sm:col-span-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#89938D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search feature name or label (e.g., EXT_SOURCE, BUREAU)…"
                aria-label="Search feature dictionary"
                className="w-full pl-8 pr-3 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#158444]/30"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-[#158444] hover:bg-[#106B37] text-white text-[11.5px] font-semibold cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>

          <select
            value={familyFilter}
            onChange={(e) => applyChange(() => setFamilyFilter(e.target.value))}
            aria-label="Filter by feature family"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613]"
          >
            <option value="ALL">All Families ({totalFeatures})</option>
            {familyEntries.map(([fam, cnt]) => (
              <option key={fam} value={fam}>
                {fam} ({cnt})
              </option>
            ))}
          </select>

          <select
            value={tableFilter}
            onChange={(e) => applyChange(() => setTableFilter(e.target.value))}
            aria-label="Filter by source table"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613]"
          >
            <option value="ALL">All Source Tables</option>
            {tableEntries.map(([tbl, cnt]) => (
              <option key={tbl} value={tbl}>
                {tbl} ({cnt})
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => applyChange(() => setTypeFilter(e.target.value))}
            aria-label="Filter by data type"
            className="px-2.5 py-2 text-[12px] rounded-lg border border-[#D5DDD7] bg-[#FAFBF9] text-[#111613]"
          >
            <option value="ALL">All Data Types</option>
            <option value="numeric">numeric ({numericCount})</option>
            <option value="categorical">categorical ({catCount})</option>
          </select>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#EEF2EE]">
          <table className="w-full text-left border-collapse text-[11.5px] min-w-[920px]">
            <thead>
              <tr className="bg-[#F8FAF8] border-b border-[#E5EAE6] text-[10px] font-semibold text-[#555E57] uppercase tracking-wide">
                <th className="py-2.5 px-3">Feature Name</th>
                <th className="py-2.5 px-2">Family</th>
                <th className="py-2.5 px-2">Type</th>
                <th className="py-2.5 px-2">Source Table</th>
                <th className="py-2.5 px-2">Description / Documentation</th>
                <th className="py-2.5 px-3">Derivation / Lineage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EE]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#555E57]">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#158444]" />
                    Loading feature dictionary…
                  </td>
                </tr>
              ) : !data || data.features.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#89938D]">
                    No features match the current search or filters.
                  </td>
                </tr>
              ) : (
                data.features.map((f) => {
                  const isCurated = f.description_status === "curated" && Boolean(f.description);
                  const isSensitive = f.feature_name === "CODE_GENDER" || f.feature_name === "DAYS_BIRTH";
                  return (
                    <tr key={f.feature_name} className={isSensitive ? "bg-[#FEFCE8]/60" : "hover:bg-[#FAFBF9]"}>
                      <td className="py-2.5 px-3 align-top">
                        <span className="font-mono font-bold text-[#111613] break-all">{f.feature_name}</span>
                        {isSensitive && (
                          <span className="inline-flex mt-1 px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[9.5px] font-semibold">
                            Sensitive Attribute (Active)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        <span className="inline-flex px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#158444] text-[10px] font-semibold">
                          {f.feature_family}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            f.data_type === "categorical"
                              ? "bg-[#F0F9FF] text-[#0369A1]"
                              : "bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          {f.data_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 align-top font-mono text-[10.5px] text-[#555E57]">
                        {f.source_table}
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        {isCurated ? (
                          <span className="text-[#111613] font-medium">{f.description}</span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F8FAF8] border border-[#E5EAE6] text-[#89938D] text-[10px] italic">
                            Requires documentation
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 align-top text-[10.5px] text-[#555E57] max-w-[260px]">
                        <div className="font-semibold text-[#111613]">{f.derived_status}</div>
                        <div className="text-[10px] text-[#89938D]">{f.inclusion_exclusion_reason}</div>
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

        {data && (
          <p className="text-[10.5px] text-[#89938D] font-mono pt-2 border-t border-[#F2F4F2]">
            Sources: {data.sources.join(" · ")}
          </p>
        )}
      </article>
    </div>
  );
}
