"use client";

import { useEffect, useRef } from "react";
import {
  CheckCircle2,
  EyeOff,
  MessageSquare,
  QrCode,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import type { MatchCandidateDTO } from "@/lib/types";

interface MatchesDrawerProps {
  open: boolean;
  onClose: () => void;
  matches: MatchCandidateDTO[];
  onSelectMatch: (match: MatchCandidateDTO) => void;
}

export function MatchesDrawer({
  open,
  onClose,
  matches,
  onSelectMatch,
}: MatchesDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const highMatches = matches.filter((m) => m.matchScore >= 65);
  const lowMatches = matches.filter((m) => m.matchScore < 65);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="matches-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-800 bg-[#0b101d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2
              id="matches-drawer-title"
              className="flex items-center gap-2 text-base font-bold text-white"
            >
              <Sparkles className="h-4 w-4 text-indigo-300" aria-hidden="true" />
              Matches &amp; Notifications
            </h2>
            <p className="text-xs text-slate-300">
              Autonomous matches &ge; 65% ready for interactive ownership verification
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close matches drawer"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {highMatches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center">
              <p className="text-sm font-medium text-slate-200">
                No high-confidence matches yet
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Load Hackathon Demo Data or submit a Lost/Found pair to trigger the Matcher Agent.
              </p>
            </div>
          ) : (
            highMatches.map((m) => (
              <article
                key={m.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4 shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-200">
                    {m.matchScore}% Match
                  </span>
                  <span className="text-[11px] text-slate-300">
                    Visual/Semantic {m.semanticScore}% • Spatio-Temporal{" "}
                    {m.spatioTemporalScore}%
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-slate-950/90 p-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-rose-300">
                      Lost ({m.lostItem.zone})
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-xs font-medium text-white">
                      {m.lostItem.title}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-300">
                      <span>Found ({m.foundItem.zone})</span>
                      {m.foundItem.imageRedacted && (
                        <EyeOff
                          aria-label="Sensitive preview masked"
                          className="h-3 w-3 text-amber-300"
                        />
                      )}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-xs font-medium text-white">
                      {m.foundItem.title}
                    </div>
                  </div>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                  {m.matchReason}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Status:{" "}
                    <span className="text-white">
                      {m.status.replaceAll("_", " ")}
                    </span>
                  </span>

                  {m.status === "VERIFIED" || m.claimPass ? (
                    <button
                      type="button"
                      onClick={() => onSelectMatch(m)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      View Claim Pass
                    </button>
                  ) : m.status === "ESCALATED_TO_DESK" ? (
                    <button
                      type="button"
                      onClick={() => onSelectMatch(m)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Escalated (View Chat)
                    </button>
                  ) : m.status === "REJECTED" ? (
                    <button
                      type="button"
                      onClick={() => onSelectMatch(m)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Rejected
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectMatch(m)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      {m.verificationSession
                        ? "Resume Verification"
                        : "Start Verification Chat"}
                    </button>
                  )}
                </div>
              </article>
            ))
          )}

          {lowMatches.length > 0 && (
            <div className="pt-2">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Lower-Confidence Candidates (&lt; 65%)
              </div>
              <div className="space-y-2">
                {lowMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs text-slate-300"
                  >
                    <span className="truncate pr-2">
                      {m.lostItem.title} ↔ {m.foundItem.title}
                    </span>
                    <span className="shrink-0 font-semibold text-white">
                      {m.matchScore}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {highMatches.some((m) => m.claimPass?.currentStage === "Returned") && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Returned items remain archived for audit transparency.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
