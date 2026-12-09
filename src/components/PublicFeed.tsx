"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  Clock,
  EyeOff,
  Lock,
  MapPin,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import { CAMPUS_ZONES, type PublicItemReport } from "@/lib/types";

interface PublicFeedProps {
  reports: PublicItemReport[];
  onInspectMatches: () => void;
  onGoReport: () => void;
}

const STATUS_BADGE: Record<string, string> = {
  OPEN: "border-slate-600 bg-slate-800 text-slate-200",
  MATCHED: "border-indigo-500/40 bg-indigo-500/20 text-indigo-200",
  VERIFIED: "border-emerald-500/40 bg-emerald-500/20 text-emerald-200",
  READY_FOR_PICKUP: "border-cyan-500/40 bg-cyan-500/20 text-cyan-200",
  RETURNED: "border-emerald-500/50 bg-emerald-600/25 text-emerald-100",
};

export function PublicFeed({
  reports,
  onInspectMatches,
  onGoReport,
}: PublicFeedProps) {
  const [typeFilter, setTypeFilter] = useState<"ALL" | "LOST" | "FOUND">("ALL");
  const [zoneFilter, setZoneFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (typeFilter !== "ALL" && r.type !== typeFilter) return false;
      if (zoneFilter !== "ALL" && r.zone !== zoneFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay =
          `${r.title} ${r.description} ${r.category} ${r.brand} ${r.colors.join(" ")} ${r.distinguishingFeatures.join(" ")} ${r.zone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, typeFilter, zoneFilter, query]);

  return (
    <section aria-label="Public Lost and Found Feed" className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "LOST", "FOUND"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={typeFilter === t}
              onClick={() => setTypeFilter(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400 ${
                typeFilter === t
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-700 bg-slate-900 text-slate-200 hover:text-white"
              }`}
            >
              {t === "ALL"
                ? `All Reports (${reports.length})`
                : t === "LOST"
                  ? "Lost Items"
                  : "Found Items"}
            </button>
          ))}

          <label htmlFor="feed-zone-filter" className="sr-only">
            Filter by campus zone
          </label>
          <select
            id="feed-zone-filter"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none"
          >
            <option value="ALL">All Campus Zones</option>
            {CAMPUS_ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="feed-search-input" className="sr-only">
            Search lost and found items
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-300"
          />
          <input
            id="feed-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand, color, feature..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950/80 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center">
          <Sparkles className="mb-3 h-8 w-8 text-indigo-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-white">
            No matching items in the feed yet
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-300">
            Click &ldquo;Load Hackathon Demo Data&rdquo; in the top bar for instant realistic pairs, or submit a new Lost/Found item report.
          </p>
          <button
            type="button"
            onClick={onGoReport}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Report an Item
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/75 shadow-lg transition hover:border-slate-700"
            >
              <div className="relative h-44 w-full overflow-hidden border-b border-slate-800 bg-slate-950">
                {item.imageData ? (
                  <Image
                    src={item.imageData}
                    alt={
                      item.imageRedacted
                        ? "Redacted sensitive item preview"
                        : item.title
                    }
                    fill
                    unoptimized
                    className={`object-cover transition duration-300 ${
                      item.imageRedacted ? "scale-110 blur-xl brightness-50" : ""
                    }`}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                    No photo attached
                  </div>
                )}

                {item.imageRedacted && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/60 px-4 text-center backdrop-blur-sm">
                    <div className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/20">
                      <EyeOff className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-semibold text-amber-200">
                      Sensitive Info Masked
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-200">
                      ID / personal cards hidden until ownership verified
                    </span>
                  </div>
                )}

                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      item.type === "LOST"
                        ? "bg-rose-600 text-white"
                        : "bg-emerald-400 text-slate-950"
                    }`}
                  >
                    {item.type}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                      STATUS_BADGE[item.status] ?? STATUS_BADGE.OPEN
                    }`}
                  >
                    {item.status.replaceAll("_", " ")}
                  </span>
                </div>

                {item.hasSensitiveInfo && (
                  <span
                    title="Flagged by IntakeAgent as containing sensitive ID/card/screen info"
                    className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-slate-950/90 px-2 py-0.5 text-[10px] font-medium text-amber-200"
                  >
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    Privacy Guard
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-sm font-semibold leading-snug text-white">
                    {item.title}
                  </h3>

                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-300">
                    {item.imageRedacted ? item.aiSummary : item.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-200">
                      <Tag className="h-3 w-3 text-indigo-300" aria-hidden="true" />
                      {item.category}
                    </span>
                    {item.brand !== "Unbranded / Unknown" && (
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-200">
                        {item.brand}
                      </span>
                    )}
                    {item.colors.slice(0, 2).map((c) => (
                      <span
                        key={c}
                        className="rounded-md border border-slate-700 px-2 py-0.5 text-[11px] capitalize text-slate-200"
                      >
                        {c}
                      </span>
                    ))}
                  </div>

                  {!item.imageRedacted && item.distinguishingFeatures.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {item.distinguishingFeatures.slice(0, 3).map((feat) => (
                        <span
                          key={feat}
                          className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-200"
                        >
                          • {feat}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-[11px] text-slate-300">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                      {item.zone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-300" aria-hidden="true" />
                      {new Date(item.occurredAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {(item.status === "MATCHED" ||
                    item.status === "READY_FOR_PICKUP" ||
                    item.status === "VERIFIED") && (
                    <button
                      type="button"
                      onClick={onInspectMatches}
                      className="font-semibold text-indigo-300 hover:text-indigo-200 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400"
                    >
                      View Match →
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
