"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { HeaderBar, type ActiveTab } from "@/components/HeaderBar";
import { PublicFeed } from "@/components/PublicFeed";
import { ReportForm } from "@/components/ReportForm";
import { MatchesDrawer } from "@/components/MatchesDrawer";
import { VerificationModal } from "@/components/VerificationModal";
import { StaffDashboard } from "@/components/StaffDashboard";
import type {
  AgentLogDTO,
  ClaimPassDTO,
  MatchCandidateDTO,
  PublicItemReport,
} from "@/lib/types";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("feed");
  const [reports, setReports] = useState<PublicItemReport[]>([]);
  const [matches, setMatches] = useState<MatchCandidateDTO[]>([]);
  const [escalatedMatches, setEscalatedMatches] = useState<MatchCandidateDTO[]>([]);
  const [claimPasses, setClaimPasses] = useState<ClaimPassDTO[]>([]);
  const [agentLogs, setAgentLogs] = useState<AgentLogDTO[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [stats, setStats] = useState({
    totalReports: 0,
    activeMatches: 0,
    escalatedDisputes: 0,
    verifiedPasses: 0,
  });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    const [reportsRes, dashRes] = await Promise.all([
      fetch("/api/reports", { cache: "no-store" }),
      fetch("/api/dashboard", { cache: "no-store" }),
    ]);

    if (reportsRes.ok) {
      const rData = await reportsRes.json();
      setReports(rData.reports ?? []);
    }

    if (dashRes.ok) {
      const dData = await dashRes.json();
      setGeminiConfigured(Boolean(dData.geminiConfigured));
      setStats(
        dData.stats ?? {
          totalReports: 0,
          activeMatches: 0,
          escalatedDisputes: 0,
          verifiedPasses: 0,
        }
      );
      setMatches(dData.matches ?? []);
      setEscalatedMatches(dData.escalatedMatches ?? []);
      setClaimPasses(dData.claimPasses ?? []);
      setAgentLogs(dData.agentLogs ?? []);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      const [reportsRes, dashRes] = await Promise.all([
        fetch("/api/reports", { cache: "no-store" }),
        fetch("/api/dashboard", { cache: "no-store" }),
      ]);
      if (cancelled) return;
      if (reportsRes.ok) {
        const rData = await reportsRes.json();
        setReports(rData.reports ?? []);
      }
      if (dashRes.ok) {
        const dData = await dashRes.json();
        setGeminiConfigured(Boolean(dData.geminiConfigured));
        setStats(
          dData.stats ?? {
            totalReports: 0,
            activeMatches: 0,
            escalatedDisputes: 0,
            verifiedPasses: 0,
          }
        );
        setMatches(dData.matches ?? []);
        setEscalatedMatches(dData.escalatedMatches ?? []);
        setClaimPasses(dData.claimPasses ?? []);
        setAgentLogs(dData.agentLogs ?? []);
      }
    }
    loadInitial().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSeedDemo() {
    setSeeding(true);
    setBanner(null);
    setSelectedMatchId(null);
    setDrawerOpen(false);
    try {
      const res = await fetch("/api/demo/seed", { method: "POST" });
      if (!res.ok) throw new Error("Failed to seed demo data");
      await refreshAll();
      setBanner(
        "Loaded 5 Hackathon Demo Lost & Found pairs (including masked ID/Wallet previews, escalated laptop claim, and live Claim Pass QR)."
      );
      setTimeout(() => setBanner(null), 6000);
    } catch (err) {
      console.error(err);
    } finally {
      setSeeding(false);
    }
  }

  const selectedMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) ?? null,
    [matches, selectedMatchId]
  );

  const highConfidenceCount = useMemo(
    () =>
      matches.filter((m) => m.matchScore >= 65 && m.status !== "REJECTED").length,
    [matches]
  );

  return (
    <div className="min-h-screen bg-[#070b14]">
      <HeaderBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        geminiConfigured={geminiConfigured}
        matchBadgeCount={highConfidenceCount}
        onOpenDrawer={() => setDrawerOpen(true)}
        onSeedDemo={handleSeedDemo}
        seeding={seeding}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {banner && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-center justify-between rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-medium text-cyan-100"
          >
            <span>{banner}</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="ml-4 shrink-0 rounded-lg bg-cyan-500/25 px-2.5 py-1 font-semibold text-cyan-50 hover:bg-cyan-500/35"
            >
              Open Matches Drawer →
            </button>
          </div>
        )}

        {activeTab === "feed" && (
          <PublicFeed
            reports={reports}
            onInspectMatches={() => setDrawerOpen(true)}
            onGoReport={() => setActiveTab("report")}
          />
        )}

        {activeTab === "report" && (
          <ReportForm
            onSubmitted={refreshAll}
            onOpenMatchVerification={(m) => {
              setSelectedMatchId(m.id);
            }}
          />
        )}

        {activeTab === "dashboard" && (
          <StaffDashboard
            stats={stats}
            matches={matches}
            escalatedMatches={escalatedMatches}
            claimPasses={claimPasses}
            agentLogs={agentLogs}
            onInspectMatch={(m) => setSelectedMatchId(m.id)}
            onRefresh={refreshAll}
          />
        )}
      </main>

      <MatchesDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        matches={matches}
        onSelectMatch={(m) => {
          setDrawerOpen(false);
          setSelectedMatchId(m.id);
        }}
      />

      {selectedMatch && (
        <VerificationModal
          key={selectedMatch.id}
          match={selectedMatch}
          onClose={() => setSelectedMatchId(null)}
          onUpdated={refreshAll}
        />
      )}
    </div>
  );
}
