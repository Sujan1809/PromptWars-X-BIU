"use client";

import Image from "next/image";
import { CheckCircle2, Clock, Loader2, MapPin, QrCode } from "lucide-react";
import type { ClaimPassDTO } from "@/lib/types";

const RECOVERY_STAGES = [
  "Reported",
  "Matched",
  "Verified",
  "Ready for Pickup",
  "Returned",
] as const;

interface ClaimPassCardProps {
  claimPass: ClaimPassDTO;
  qrDataUrl: string | null;
  markingReturned: boolean;
  onMarkReturned: () => void;
}

/**
 * Renders the verified Digital Claim Pass, scannable QR code, campus desk handoff
 * instructions, and the 5-stage recovery timeline.
 */
export function ClaimPassCard({
  claimPass,
  qrDataUrl,
  markingReturned,
  onMarkReturned,
}: ClaimPassCardProps) {
  return (
    <section
      aria-label="Digital Claim Pass"
      className="rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-emerald-950/60 to-slate-900 p-5"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200">
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            Digital Claim Pass • {claimPass.claimToken}
          </div>
          <h3 className="text-base font-bold text-white">
            Ready for Safe Campus Handoff
          </h3>
          <div className="space-y-1 text-xs text-slate-200">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>{claimPass.pickupDesk}</span>
            </p>
            <p className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
              <span>{claimPass.deskHours}</span>
            </p>
            <p className="pt-1 text-slate-300">{claimPass.handoffInstructions}</p>
          </div>
        </div>

        {qrDataUrl && (
          <div className="flex shrink-0 flex-col items-center rounded-xl bg-white p-2.5 shadow-lg">
            <Image
              src={qrDataUrl}
              alt={`QR Code for Claim Pass ${claimPass.claimToken}`}
              width={128}
              height={128}
              unoptimized
              className="h-32 w-32"
            />
            <span className="mt-1 font-mono text-[11px] font-bold text-slate-900">
              {claimPass.claimToken}
            </span>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-emerald-500/25 pt-4">
        <div className="mb-3 text-xs font-semibold text-emerald-200">
          Recovery Status Timeline
        </div>
        <ol className="grid grid-cols-5 gap-2" aria-label="Recovery stages">
          {RECOVERY_STAGES.map((stage) => {
            const completed = claimPass.timeline.some((t) => t.stage === stage);
            const isCurrent = claimPass.currentStage === stage;
            return (
              <li
                key={stage}
                className={`rounded-lg border p-2 text-center ${
                  completed
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-100"
                    : "border-slate-700 bg-slate-950/70 text-slate-300"
                }`}
              >
                <div className="flex justify-center">
                  <CheckCircle2
                    aria-hidden="true"
                    className={`h-4 w-4 ${
                      completed ? "text-emerald-400" : "text-slate-500"
                    }`}
                  />
                </div>
                <div className="mt-1 text-[10px] font-semibold leading-tight">
                  {stage}
                </div>
                {isCurrent && (
                  <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                    Current
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {claimPass.currentStage !== "Returned" && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={onMarkReturned}
              disabled={markingReturned}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 focus:outline-2 focus:outline-offset-2 focus:outline-emerald-400 disabled:opacity-60"
            >
              {markingReturned ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Confirm Item Returned at Desk
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
