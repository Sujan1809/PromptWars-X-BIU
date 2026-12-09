"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  QrCode,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  AgentLogDTO,
  ClaimPassDTO,
  MatchCandidateDTO,
} from "@/lib/types";

interface StaffDashboardProps {
  stats: {
    totalReports: number;
    activeMatches: number;
    escalatedDisputes: number;
    verifiedPasses: number;
  };
  matches: MatchCandidateDTO[];
  escalatedMatches: MatchCandidateDTO[];
  claimPasses: ClaimPassDTO[];
  agentLogs: AgentLogDTO[];
  onInspectMatch: (match: MatchCandidateDTO) => void;
  onRefresh: () => Promise<void>;
}

const AGENT_BADGE: Record<string, string> = {
  IntakeAgent: "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
  MatcherAgent: "border-indigo-500/40 bg-indigo-500/15 text-indigo-200",
  VerifierAgent: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  CoordinatorAgent: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
};

export function StaffDashboard({
  stats,
  matches,
  escalatedMatches,
  claimPasses,
  agentLogs,
  onInspectMatch,
  onRefresh,
}: StaffDashboardProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleResolveEscalation(
    matchId: string,
    resolution: "APPROVE" | "REJECT"
  ) {
    setBusyId(matchId);
    try {
      await fetch(`/api/claims/${matchId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESOLVE_ESCALATION",
          resolution,
        }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkReturned(claimPassId: string) {
    setBusyId(claimPassId);
    try {
      await fetch(`/api/claims/${claimPassId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MARK_RETURNED" }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section
      aria-label="Staff and Organizer Dashboard"
      className="space-y-6"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="text-xs text-slate-300">Total Reports</div>
          <div className="mt-1 text-2xl font-bold text-white">
            {stats.totalReports}
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-500/35 bg-slate-900/75 p-4">
          <div className="text-xs text-indigo-200">Active Matches (&ge; 65%)</div>
          <div className="mt-1 text-2xl font-bold text-white">
            {stats.activeMatches}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-500/35 bg-slate-900/75 p-4">
          <div className="text-xs text-amber-200">Escalated Disputes</div>
          <div className="mt-1 text-2xl font-bold text-white">
            {stats.escalatedDisputes}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-500/35 bg-slate-900/75 p-4">
          <div className="text-xs text-emerald-200">Claim Passes Issued</div>
          <div className="mt-1 text-2xl font-bold text-white">
            {stats.verifiedPasses}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-500/35 bg-slate-900/75 p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-amber-100">
          <AlertTriangle className="h-4 w-4 text-amber-300" aria-hidden="true" />
          Escalated Disputes Needing Human Review ({escalatedMatches.length})
        </h2>

        {escalatedMatches.length === 0 ? (
          <p className="mt-3 text-xs text-slate-300">
            No borderline claims currently awaiting staff desk review.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {escalatedMatches.map((m) => (
              <div
                key={m.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/85 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-amber-500/25 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                      Confidence{" "}
                      {m.verificationSession?.verificationConfidence ?? 0}%
                    </span>
                    <span className="text-xs font-semibold text-white">
                      {m.lostItem.title} ↔ {m.foundItem.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {m.verificationSession?.decisionReason || m.matchReason}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectMatch(m)}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800"
                  >
                    Inspect Chat
                  </button>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleResolveEscalation(m.id, "APPROVE")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {busyId === m.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Approve &amp; Issue Pass
                  </button>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleResolveEscalation(m.id, "REJECT")}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-7">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-indigo-300" aria-hidden="true" />
            Active Matches &amp; Claim Passes ({matches.length})
          </h2>
          <div className="mt-4 space-y-2.5">
            {matches.length === 0 ? (
              <p className="text-xs text-slate-300">No matches recorded yet.</p>
            ) : (
              matches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-indigo-300">
                        {m.matchScore}%
                      </span>
                      <span className="truncate text-xs font-semibold text-white">
                        {m.foundItem.title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300">
                      {m.lostItem.zone} ↔ {m.foundItem.zone} • Status:{" "}
                      <span className="text-white">{m.status}</span>
                      {m.claimPass && ` • Token ${m.claimPass.claimToken}`}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {m.claimPass && m.claimPass.currentStage !== "Returned" && (
                      <button
                        type="button"
                        disabled={busyId === m.claimPass.id}
                        onClick={() => handleMarkReturned(m.claimPass!.id)}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                      >
                        Mark Returned
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onInspectMatch(m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-100 hover:bg-slate-800"
                    >
                      <QrCode className="h-3 w-3" aria-hidden="true" />
                      Inspect
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {claimPasses.length > 0 && (
            <div className="mt-5 border-t border-slate-800 pt-4">
              <div className="mb-2 text-xs font-semibold text-slate-200">
                Issued Recovery Passes
              </div>
              <div className="space-y-2">
                {claimPasses.map((cp) => (
                  <div
                    key={cp.id}
                    className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-emerald-300">
                        {cp.claimToken}
                      </span>
                      <span className="ml-2 text-slate-300">
                        {cp.pickupDesk}
                      </span>
                    </div>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-cyan-200">
                      {cp.currentStage}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Activity className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            Autonomous Agent Activity Log
          </h2>
          <div className="mt-4 max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
            {agentLogs.length === 0 ? (
              <p className="text-xs text-slate-300">
                Agent executions will stream here as items are submitted, matched, verified, and coordinated.
              </p>
            ) : (
              agentLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/85 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        AGENT_BADGE[log.agentName] ??
                        "border-slate-700 bg-slate-800 text-slate-200"
                      }`}
                    >
                      {log.agentName}
                    </span>
                    <span className="text-[10px] text-slate-300">
                      {new Date(log.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  </div>
                  <div className="mt-1.5 font-mono text-[10px] text-slate-300">
                    {log.action} • {log.status}
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-100">
                    {log.summary}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
