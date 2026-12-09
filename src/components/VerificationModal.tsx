"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import {
  EyeOff,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { ClaimPassCard } from "./ClaimPassCard";
import type {
  ClaimPassDTO,
  MatchCandidateDTO,
  VerificationSessionDTO,
} from "@/lib/types";

interface VerificationModalProps {
  match: MatchCandidateDTO;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

export function VerificationModal({
  match,
  onClose,
  onUpdated,
}: VerificationModalProps) {
  const [session, setSession] = useState<VerificationSessionDTO | null>(
    match.verificationSession ?? null
  );
  const [claimPass, setClaimPass] = useState<ClaimPassDTO | null>(
    match.claimPass ?? null
  );
  const [qrState, setQrState] = useState<{
    payload: string;
    url: string;
  } | null>(null);
  const [input, setInput] = useState("");
  const [loadingStart, setLoadingStart] = useState(!match.verificationSession);
  const [sending, setSending] = useState(false);
  const [markingReturned, setMarkingReturned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (match.verificationSession) return;

    let cancelled = false;
    async function initSession() {
      try {
        const res = await fetch("/api/verify/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ matchId: match.id }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to start verifier");
        if (!cancelled) {
          setSession(data.session);
          await onUpdated();
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to initialize chat"
          );
        }
      } finally {
        if (!cancelled) setLoadingStart(false);
      }
    }

    initSession();
    return () => {
      cancelled = true;
    };
  }, [match.id, match.verificationSession, onUpdated]);

  useEffect(() => {
    const payload = claimPass?.qrPayload;
    if (!payload) return;

    let cancelled = false;
    QRCode.toDataURL(payload, {
      width: 200,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQrState({ payload, url });
      })
      .catch(() => {
        if (!cancelled) setQrState(null);
      });

    return () => {
      cancelled = true;
    };
  }, [claimPass?.qrPayload]);

  const qrDataUrl =
    claimPass?.qrPayload && qrState?.payload === claimPass.qrPayload
      ? qrState.url
      : null;

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/verify/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: match.id,
          message: input.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification evaluation failed");
      setSession(data.session);
      if (data.claimPass) {
        setClaimPass(data.claimPass);
      }
      setInput("");
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send answer");
    } finally {
      setSending(false);
    }
  }

  async function handleMarkReturned() {
    if (!claimPass) return;
    setMarkingReturned(true);
    try {
      const res = await fetch(`/api/claims/${claimPass.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MARK_RETURNED" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update stage");
      setClaimPass(data.claimPass);
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setMarkingReturned(false);
    }
  }

  const decision = session?.decision ?? "IN_PROGRESS";
  const confidence = session?.verificationConfidence ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0b101d] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-500/25 px-2 py-0.5 text-xs font-bold text-indigo-200">
                {match.matchScore}% Match
              </span>
              <span className="text-xs font-semibold text-slate-300">
                Ownership Verifier &amp; Recovery Coordinator
              </span>
            </div>
            <h2
              id="verification-modal-title"
              className="mt-1 text-base font-bold text-white"
            >
              {match.foundItem.title}
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4 sm:grid-cols-2">
            <div className="flex items-center gap-3">
              {match.foundItem.imageData && (
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
                  <Image
                    src={match.foundItem.imageData}
                    alt={
                      match.foundItem.imageRedacted && !claimPass
                        ? "Redacted item preview"
                        : match.foundItem.title
                    }
                    fill
                    unoptimized
                    className={`object-cover ${
                      match.foundItem.imageRedacted && !claimPass
                        ? "scale-110 blur-lg brightness-50"
                        : ""
                    }`}
                  />
                  {match.foundItem.imageRedacted && !claimPass && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <EyeOff
                        aria-hidden="true"
                        className="h-4 w-4 text-amber-300"
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="text-xs">
                <div className="font-semibold text-slate-100">
                  Zone: {match.foundItem.zone}
                </div>
                <div className="text-slate-300">
                  {match.foundItem.imageRedacted && !claimPass
                    ? "Sensitive image stays blurred until VERIFIED."
                    : "Preview unlocked for verified claimant."}
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center" aria-live="polite">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Verification Confidence</span>
                <span className="font-bold text-white">{confidence}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={confidence}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Verification confidence"
                className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800"
              >
                <div
                  className={`h-full transition-all duration-500 ${
                    confidence >= 75
                      ? "bg-emerald-500"
                      : confidence >= 45
                        ? "bg-amber-500"
                        : "bg-indigo-500"
                  }`}
                  style={{ width: `${confidence}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold">
                {decision === "VERIFIED" && (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                    VERIFIED
                  </span>
                )}
                {decision === "ESCALATED_TO_DESK" && (
                  <span className="inline-flex items-center gap-1 text-amber-200">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                    ESCALATED TO DESK
                  </span>
                )}
                {decision === "REJECTED" && (
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                    REJECTED
                  </span>
                )}
                {decision === "IN_PROGRESS" && (
                  <span className="text-indigo-200">
                    Awaiting Claimant Verification
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            aria-live="polite"
            className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4"
          >
            {loadingStart ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-300">
                <Loader2
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin text-indigo-400"
                />
                Generating secret-safe ownership verification questions...
              </div>
            ) : (
              session?.messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-800 bg-slate-900 text-slate-100"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-100"
            >
              {error}
            </div>
          )}

          {decision === "IN_PROGRESS" && !loadingStart && (
            <form onSubmit={handleSend} className="space-y-2">
              <div className="flex gap-2">
                <label htmlFor="verification-reply" className="sr-only">
                  Ownership verification answer
                </label>
                <input
                  id="verification-reply"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Answer the verification questions with specific details..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400 disabled:opacity-60"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Verify
                </button>
              </div>
              <p className="text-[11px] text-slate-300">
                Include specific ID/card numbers, sticker names, dent locations, or hidden inner items to reach &ge; 75% confidence.
              </p>
            </form>
          )}

          {claimPass && (
            <ClaimPassCard
              claimPass={claimPass}
              qrDataUrl={qrDataUrl}
              markingReturned={markingReturned}
              onMarkReturned={handleMarkReturned}
            />
          )}
        </div>
      </div>
    </div>
  );
}
