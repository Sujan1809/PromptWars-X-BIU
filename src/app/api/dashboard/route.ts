import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasGeminiKey } from "@/lib/gemini";
import {
  safeJsonParse,
  toClaimPassDTO,
  toMatchCandidateDTO,
} from "@/lib/redaction";

/**
 * `GET /api/dashboard`
 * Returns Staff / Organizer Dashboard metrics, active matches, escalated disputes,
 * issued Claim Passes, and the autonomous Agent Activity Log.
 */
export async function GET() {
  try {
    const [reportsCount, matchesRaw, claimsRaw, logsRaw] = await Promise.all([
      prisma.itemReport.count(),
      prisma.matchCandidate.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          lostItem: true,
          foundItem: true,
          verificationSession: true,
          claimPass: true,
        },
      }),
      prisma.claimPass.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.agentLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    const matches = matchesRaw.map(toMatchCandidateDTO);
    const escalatedMatches = matches.filter(
      (m) => m.status === "ESCALATED_TO_DESK"
    );
    const claimPasses = claimsRaw.map(toClaimPassDTO);
    const agentLogs = logsRaw.map((l) => ({
      id: l.id,
      agentName: l.agentName,
      action: l.action,
      status: l.status,
      summary: l.summary,
      metadata: safeJsonParse<Record<string, unknown>>(l.metadataJson, {}),
      relatedReportId: l.relatedReportId,
      relatedMatchId: l.relatedMatchId,
      createdAt: l.createdAt.toISOString(),
    }));

    return NextResponse.json({
      geminiConfigured: hasGeminiKey(),
      stats: {
        totalReports: reportsCount,
        activeMatches: matches.filter((m) => m.matchScore >= 65).length,
        escalatedDisputes: escalatedMatches.length,
        verifiedPasses: claimPasses.length,
      },
      matches,
      escalatedMatches,
      claimPasses,
      agentLogs,
    });
  } catch (error) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard data" },
      { status: 500 }
    );
  }
}
