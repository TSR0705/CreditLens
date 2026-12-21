"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileBadge2, Fingerprint, Info, Loader2, XCircle } from "lucide-react";
import { ApiError, fetchModelCard } from "@/lib/api";
import type { ModelCardData } from "@/types";

function renderVal(v: unknown): string {
  if (v == null) return "—";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

export default function ModelCardPage() {
  const [data, setData] = useState<ModelCardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchModelCard()
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load model card artifact.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="cl-card p-10 bg-white flex items-center justify-center gap-3 text-sm text-[#555E57]">
        <Loader2 className="w-4 h-4 animate-spin text-[#158444]" />
        <span>Loading model card and SHA-256 evidence ledger…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
          Model Card &amp; Evidence Ledger
        </h1>
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error || "Model card artifact is unavailable from the backend."}
        </div>
      </div>
    );
  }

  const mc = data.model_card as Record<string, Record<string, unknown> | undefined>;
  const ident = mc.project_identification ?? {};
  const arch = mc.model_architecture ?? {};
  const valPerf = mc.validation_performance ?? {};
  const testPerf = mc.final_test_evaluation ?? {};
  const gov = mc.governance_and_intended_use ?? {};
  const e7Card = mc.subgroup_audit_findings_e7 ?? {};
  const e7Unresolved = e7Card.unresolved_experiment_registry_discrepancy as Record<string, unknown> | undefined;
  const e7UnresolvedVals = e7Unresolved?.recorded_values as Record<string, unknown> | undefined;
  const e7Primary = Array.isArray(e7Card.subgroups_evaluated)
    ? (e7Card.subgroups_evaluated[0] as Record<string, unknown> | undefined)
    : undefined;
  const sfDisclosure = mc.sensitive_features_disclosure ?? {};
  const testValFit = testPerf.phase8_val_fit_isotonic_legacy as Record<string, unknown> | undefined;
  const testOof = testPerf.phase11_oof_isotonic_served_rescored as Record<string, unknown> | undefined;
  const testUncal = testPerf.uncalibrated_tuned_xgboost as Record<string, unknown> | undefined;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#111613] tracking-tight">
            Model Card &amp; Evidence Ledger
          </h1>
          <p className="text-[13px] text-[#555E57] mt-1">
            Reconciled model identity (M8), artifact SHA-256 evidence hashes, active sensitive-feature disclosure, and remaining unresolved items.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#158444] text-[11px] font-semibold self-start">
          <FileBadge2 className="w-3.5 h-3.5" />
          {renderVal(ident.model_identifier)}
        </span>
      </div>

      {/* M8 Reconciliation Status & Remaining Unresolved Items */}
      <div className="rounded-xl border border-[#FECDCA] bg-[#FEF2F2] px-4 py-3.5 text-[11.5px] text-[#991B1B] space-y-1.5">
        <div className="flex items-center gap-2 font-bold text-[12.5px]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Remaining Unresolved Items (M8 Reconciled D5, D6, E7-Legacy &amp; Sensitive Features)</span>
        </div>
        <ul className="list-disc pl-5 space-y-1 leading-relaxed">
          <li>
            <strong>E7 experiment registry entry (UNRESOLVED):</strong>{" "}
            <span className="font-mono">reports/experiment_registry.csv</span> (<span className="font-mono">E7_Subgroup_Audit_Validation</span>) records{" "}
            <strong>ROC-AUC {renderVal(e7UnresolvedVals?.roc_auc)}</strong> (PR-AUC {renderVal(e7UnresolvedVals?.pr_auc)}, Brier{" "}
            {renderVal(e7UnresolvedVals?.brier_score)}), which matches none of the three tuned validation vectors; primary table now cites verified{" "}
            <span className="font-mono">reports/subgroup_analysis.csv</span> (<strong>{renderVal(e7Primary?.roc_auc)}</strong>).
          </li>
          <li>
            <strong>Phase 8 val-fit tie-handling difference (D12):</strong> Locked CSV records{" "}
            <strong>
              {renderVal(testValFit?.roc_auc)} / {renderVal(testValFit?.pr_auc)}
            </strong>{" "}
            vs. re-scored <strong>0.788386 / 0.271461</strong> (Brier, log loss, and confusion counts match identically).
          </li>
          <li>
            <strong>Separated test blocks (D6 — Reconciled in M8):</strong> Uncalibrated (<strong>{renderVal(testUncal?.roc_auc)}</strong>),
            legacy Phase 8 val-fit (<strong>{renderVal(testValFit?.roc_auc)}</strong>), and post-Phase 11 re-scored served OOF (
            <strong>{renderVal(testOof?.roc_auc)}</strong>) are now stored in separate unmixed blocks below.
          </li>
          <li>
            <strong>Active sensitive features (D6-SF — Disclosed):</strong>{" "}
            <span className="font-mono">{Array.isArray(sfDisclosure.active_sensitive_features) ? sfDisclosure.active_sensitive_features.join(", ") : "CODE_GENDER, DAYS_BIRTH"}</span>{" "}
            are active model inputs — no fairness certification or demographic exclusion is claimed.
          </li>
        </ul>
      </div>

      {/* Path Sanitization Note */}
      <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8] px-4 py-2.5 text-[11px] text-[#854D0E] flex items-center gap-2">
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>
          {data.sanitization_note} Source: <span className="font-mono">{data.source}</span>. No canonical result is declared where artifacts conflict.
        </span>
      </div>

      {/* Evidence Ledger with SHA-256 Prefixes */}
      <article className="cl-card p-5 lg:p-6 bg-white space-y-3">
        <div className="flex items-center gap-2">
          <Fingerprint className="w-5 h-5 text-[#158444]" />
          <div>
            <h2 className="text-[17px] font-bold text-[#111613]">Evidence Ledger (Artifact SHA-256 Verification)</h2>
            <p className="text-[11.5px] text-[#89938D]">
              Maps key dashboard claims directly to their source artifact, evaluation partition, existence status, and truncated SHA-256 hash.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#EEF2EE]">
          <table className="w-full text-left border-collapse text-[12px] min-w-[780px]">
            <thead>
              <tr className="bg-[#F8FAF8] border-b border-[#E5EAE6] text-[10.5px] font-semibold text-[#555E57] uppercase tracking-wide">
                <th className="py-2.5 px-3">Claim</th>
                <th className="py-2.5 px-2.5">Recorded Value</th>
                <th className="py-2.5 px-2.5">Evaluation Partition</th>
                <th className="py-2.5 px-2.5">Artifact Path</th>
                <th className="py-2.5 px-2.5">SHA-256 Prefix</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EE]">
              {data.evidence_ledger.map((row) => (
                <tr key={`${row.claim}-${row.artifact_path}`} className="hover:bg-[#FAFBF9]">
                  <td className="py-2.5 px-3 font-semibold text-[#111613]">{row.claim}</td>
                  <td className="py-2.5 px-2.5 font-mono text-[11px] font-bold text-[#158444]">{row.value}</td>
                  <td className="py-2.5 px-2.5 text-[11px] text-[#555E57]">{row.partition}</td>
                  <td className="py-2.5 px-2.5 font-mono text-[10.5px] text-[#555E57]">{row.artifact_path}</td>
                  <td className="py-2.5 px-2.5 font-mono text-[11px] text-[#111613]">{row.sha256_prefix ?? "—"}</td>
                  <td className="py-2.5 px-3 text-right">
                    {row.exists ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E0F9E6] text-[#158444] text-[10px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] text-[10px] font-semibold">
                        <XCircle className="w-3 h-3" />
                        Missing
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {/* Core Configuration & Split Metrics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <article className="cl-card p-5 bg-white space-y-3 text-[12px]">
          <h2 className="text-[16px] font-bold text-[#111613]">Model Architecture &amp; Hyperparameters</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            <div>
              <dt className="text-[10.5px] text-[#89938D]">Family</dt>
              <dd className="font-semibold text-[#111613]">{renderVal(arch.model_family)}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] text-[#89938D]">Active Feature Count</dt>
              <dd className="font-semibold text-[#111613] tabular-nums">{renderVal(arch.feature_count)}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] text-[#89938D]">Phase / Identifier</dt>
              <dd className="font-semibold text-[#111613]">{renderVal(ident.phase)}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] text-[#89938D]">Git Commit</dt>
              <dd className="font-mono text-[11px] text-[#111613] break-all">{renderVal(ident.git_commit).slice(0, 12)}</dd>
            </div>
          </dl>
          {Boolean(arch.hyperparameters) && typeof arch.hyperparameters === "object" && (
            <div className="pt-2 border-t border-[#F2F4F2]">
              <p className="text-[10.5px] font-semibold text-[#555E57] mb-1.5">Hyperparameters (frozen Phase 8)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(arch.hyperparameters as Record<string, unknown>).map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-[#EEF2EE] bg-[#FAFBF9] px-2.5 py-1.5">
                    <span className="block font-mono text-[9.5px] text-[#89938D] truncate">{k}</span>
                    <span className="block font-bold text-[12px] text-[#111613] tabular-nums">{renderVal(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>

        <article className="cl-card p-5 bg-white space-y-3 text-[12px]">
          <h2 className="text-[16px] font-bold text-[#111613]">Intended Use, Out-of-Scope &amp; Limitations</h2>
          <div className="space-y-2.5">
            <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-3">
              <p className="text-[10.5px] font-bold text-[#158444] uppercase">Intended Use</p>
              <p className="text-[#111613] mt-0.5">{renderVal(gov.intended_use)}</p>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FEFCE8]/70 p-3">
              <p className="text-[10.5px] font-bold text-[#92400E] uppercase">Out-of-Scope Uses</p>
              <p className="text-[#111613] mt-0.5">{renderVal(gov.out_of_scope_uses)}</p>
            </div>
            <div className="rounded-xl border border-[#EEF2EE] bg-[#FAFBF9] p-3">
              <p className="text-[10.5px] font-bold text-[#555E57] uppercase">Known Limitations</p>
              <p className="text-[#111613] mt-0.5">{renderVal(gov.known_limitations)}</p>
            </div>
          </div>
        </article>
      </div>

      {/* Separated Validation vs Test (Historical) Raw Records from model_card.json */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <article className="cl-card p-5 bg-white space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#111613]">Raw <span className="font-mono text-[13px]">validation_performance</span></h2>
            <span className="px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#158444] text-[10px] font-semibold">Validation Split</span>
          </div>
          <pre className="text-[11px] font-mono bg-[#F8FAF8] border border-[#EEF2EE] rounded-xl p-3 overflow-x-auto text-[#111613] leading-relaxed">
            {JSON.stringify(valPerf, null, 2)}
          </pre>
        </article>

        <article className="cl-card p-5 bg-white space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#111613]">Raw <span className="font-mono text-[13px]">final_test_evaluation</span></h2>
            <span className="px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] text-[10px] font-semibold">Test Split (Historical Access)</span>
          </div>
          <pre className="text-[11px] font-mono bg-[#FEF2F2]/40 border border-[#FECDCA] rounded-xl p-3 overflow-x-auto text-[#111613] leading-relaxed">
            {JSON.stringify(testPerf, null, 2)}
          </pre>
        </article>
      </div>
    </div>
  );
}
