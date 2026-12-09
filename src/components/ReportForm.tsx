"use client";

import Image from "next/image";
import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { CAMPUS_ZONES, type MatchCandidateDTO, type ReportType } from "@/lib/types";

interface ReportFormProps {
  onSubmitted: () => Promise<void>;
  onOpenMatchVerification: (match: MatchCandidateDTO) => void;
}

interface SubmissionResult {
  extraction: {
    category: string;
    brand: string;
    colors: string[];
    distinguishingFeatures: string[];
    hasSensitiveInfo: boolean;
    publicSummary: string;
    aiSource: string;
  };
  matches: MatchCandidateDTO[];
}

export function ReportForm({
  onSubmitted,
  onOpenMatchVerification,
}: ReportFormProps) {
  const [type, setType] = useState<ReportType>("LOST");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [zone, setZone] = useState<string>(CAMPUS_ZONES[0]);
  const [occurredAt, setOccurredAt] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [reporterName, setReporterName] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [finderPrivateNotes, setFinderPrivateNotes] = useState("");
  const [imageData, setImageData] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmissionResult | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError("Please choose an image smaller than 4 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageData(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title,
          description,
          zone,
          occurredAt: new Date(occurredAt).toISOString(),
          reporterName: reporterName || "Campus User",
          reporterContact: reporterContact || "student@biu.edu",
          finderPrivateNotes: type === "FOUND" ? finderPrivateNotes : undefined,
          imageData,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit report");
      }

      setResult({
        extraction: data.extraction,
        matches: data.matches ?? [],
      });
      await onSubmitted();
      setTitle("");
      setDescription("");
      setFinderPrivateNotes("");
      setImageData(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Report Lost or Found Item"
      className="grid gap-6 lg:grid-cols-12"
    >
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-7"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">
              Multimodal Intake &amp; Privacy Redaction
            </h2>
            <p className="text-xs text-slate-300">
              AI extracts structured traits, masks sensitive info, and triggers autonomous matching immediately.
            </p>
          </div>
          <div
            role="group"
            aria-label="Report type"
            className="flex rounded-xl border border-slate-700 bg-slate-950 p-1"
          >
            {(["LOST", "FOUND"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={type === mode}
                onClick={() => setType(mode)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400 ${
                  type === mode
                    ? mode === "LOST"
                      ? "bg-rose-600 text-white"
                      : "bg-emerald-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Report {mode === "LOST" ? "Lost" : "Found"} Item
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="report-title"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Item Title *
            </label>
            <input
              id="report-title"
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "LOST"
                  ? "e.g., Navy HydroFlask 32oz water bottle"
                  : "e.g., Found dark blue insulated bottle with dent"
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="report-zone"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Campus Location / Zone *
            </label>
            <select
              id="report-zone"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              {CAMPUS_ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-occurred-at"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Date &amp; Time *
            </label>
            <input
              id="report-occurred-at"
              required
              type="datetime-local"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="report-description"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Description *
            </label>
            <textarea
              id="report-description"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Color, brand, stickers, damage, or exact spot where it was lost or found..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          {type === "FOUND" && (
            <div className="sm:col-span-2">
              <label
                htmlFor="report-private-notes"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-200"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Private Verification Notes (hidden from public feed)
              </label>
              <input
                id="report-private-notes"
                type="text"
                value={finderPrivateNotes}
                onChange={(e) => setFinderPrivateNotes(e.target.value)}
                placeholder="e.g., ID ends in 4829, initials A.K. on base, red sticker inside pocket"
                className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="report-name"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Your Name
            </label>
            <input
              id="report-name"
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder="Maya Lin"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="report-contact"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Campus Email / Contact
            </label>
            <input
              id="report-contact"
              type="text"
              value={reporterContact}
              onChange={(e) => setReporterContact(e.target.value)}
              placeholder="maya.lin@biu.edu"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="report-image"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              Item Photo (optional — analyzed by Gemini multimodal vision)
            </label>
            <label
              htmlFor="report-image"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/70 p-4 text-center transition hover:border-indigo-400"
            >
              {imageData ? (
                <div className="flex items-center gap-4">
                  <Image
                    src={imageData}
                    alt="Selected item upload preview"
                    width={112}
                    height={80}
                    unoptimized
                    className="h-20 w-28 rounded-lg object-cover"
                  />
                  <span className="text-xs text-indigo-300">
                    Photo attached — click to replace
                  </span>
                </div>
              ) : (
                <>
                  <ImagePlus
                    aria-hidden="true"
                    className="mb-1.5 h-6 w-6 text-slate-300"
                  />
                  <span className="text-xs text-slate-200">
                    Click to upload PNG, JPG, or WebP (max 4 MB)
                  </span>
                </>
              )}
              <input
                id="report-image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-100"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400 disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Running Intake &amp; Matcher Agents...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Submit {type === "LOST" ? "Lost" : "Found"} Report
            </>
          )}
        </button>
      </form>

      <aside
        aria-label="AI Intake and Matching Output"
        aria-live="polite"
        className="space-y-4 lg:col-span-5"
      >
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            AI Intake &amp; Matching Output
          </h3>

          {!result ? (
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Submit a Lost or Found report to inspect the structured attributes extracted by{" "}
              <code className="text-indigo-300">IntakeAgent</code> (category, brand, colors, distinguishing features, privacy redaction flag) and any instant matches scored by{" "}
              <code className="text-indigo-300">MatcherAgent</code>.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 p-3 text-xs text-emerald-100">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Report saved &amp; analyzed ({result.extraction.aiSource})
                </div>
                <p className="mt-1 text-emerald-50/90">
                  {result.extraction.publicSummary}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-slate-950 p-2.5">
                  <div className="text-[10px] uppercase text-slate-300">
                    Category
                  </div>
                  <div className="font-semibold text-white">
                    {result.extraction.category}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950 p-2.5">
                  <div className="text-[10px] uppercase text-slate-300">
                    Brand
                  </div>
                  <div className="font-semibold text-white">
                    {result.extraction.brand}
                  </div>
                </div>
              </div>

              {result.extraction.hasSensitiveInfo && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 p-3 text-xs text-amber-100">
                  <AlertTriangle
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                  />
                  <div>
                    <span className="font-semibold">Sensitive Info Detected:</span>{" "}
                    Public preview is automatically masked until ownership verification completes.
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-200">
                  Autonomous Match Candidates ({result.matches.length})
                </div>
                {result.matches.length === 0 ? (
                  <p className="text-xs text-slate-300">
                    No open opposite-type reports crossed the similarity threshold yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {result.matches.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-indigo-500/35 bg-slate-950 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-indigo-300">
                            {m.matchScore}% Match
                          </span>
                          <span className="text-[10px] text-slate-300">
                            Semantic {m.semanticScore}% • Spatio-Temporal{" "}
                            {m.spatioTemporalScore}%
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-200">
                          {m.matchReason}
                        </p>
                        {m.matchScore >= 65 && (
                          <button
                            type="button"
                            onClick={() => onOpenMatchVerification(m)}
                            className="mt-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            Verify Ownership Now →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </section>
  );
}
