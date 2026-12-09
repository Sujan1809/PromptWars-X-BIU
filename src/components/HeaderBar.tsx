"use client";

import {
  Bell,
  Database,
  LayoutGrid,
  Loader2,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export type ActiveTab = "feed" | "report" | "dashboard";

interface HeaderBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  geminiConfigured: boolean;
  matchBadgeCount: number;
  onOpenDrawer: () => void;
  onSeedDemo: () => void;
  seeding: boolean;
}

export function HeaderBar({
  activeTab,
  onTabChange,
  geminiConfigured,
  matchBadgeCount,
  onOpenDrawer,
  onSeedDemo,
  seeding,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 shadow-lg shadow-indigo-500/20"
          >
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white">
                FindPulse AI
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  geminiConfigured
                    ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                    : "border border-amber-500/40 bg-amber-500/15 text-amber-200"
                }`}
                title={
                  geminiConfigured
                    ? "Connected to Google Gemini API via @google/genai"
                    : "Running with built-in deterministic fallback responses (set GEMINI_API_KEY in .env.local for live Gemini)"
                }
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    geminiConfigured ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                {geminiConfigured ? "Gemini Live" : "Fallback Demo Mode"}
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Autonomous Multimodal Lost &amp; Found • PromptWars-X-BIU
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav
            aria-label="Primary navigation"
            className="flex items-center rounded-xl border border-slate-800 bg-slate-900/80 p-1"
          >
            <button
              type="button"
              onClick={() => onTabChange("feed")}
              aria-current={activeTab === "feed" ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400 ${
                activeTab === "feed"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-200 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Public Feed
            </button>
            <button
              type="button"
              onClick={() => onTabChange("report")}
              aria-current={activeTab === "report" ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400 ${
                activeTab === "report"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-200 hover:text-white"
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Report Lost / Found
            </button>
            <button
              type="button"
              onClick={() => onTabChange("dashboard")}
              aria-current={activeTab === "dashboard" ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400 ${
                activeTab === "dashboard"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-200 hover:text-white"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Staff / Organizer Dashboard
            </button>
          </nav>

          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label={`Matches and Notifications (${matchBadgeCount} high-confidence matches)`}
            className="relative flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-indigo-500/60 hover:bg-slate-800 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-400"
          >
            <Bell className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
            <span>Matches &amp; Notifications</span>
            {matchBadgeCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-500 px-1.5 text-[11px] font-bold text-white">
                {matchBadgeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onSeedDemo}
            disabled={seeding}
            className="flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/25 focus:outline-2 focus:outline-offset-2 focus:outline-cyan-400 disabled:opacity-60"
          >
            {seeding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{seeding ? "Seeding..." : "Load Hackathon Demo Data"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
