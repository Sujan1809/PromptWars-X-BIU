import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toMatchCandidateDTO } from "@/lib/redaction";

/**
 * `GET /api/matches`
 * Returns candidate matches ordered by score, along with the count of high-confidence (`>= 65%`) matches.
 */
export async function GET() {
  try {
    const rawMatches = await prisma.matchCandidate.findMany({
      orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
      include: {
        lostItem: true,
        foundItem: true,
        verificationSession: true,
        claimPass: true,
      },
    });

    const matches = rawMatches.map(toMatchCandidateDTO);
    const highConfidenceCount = matches.filter(
      (m) => m.matchScore >= 65 && m.status !== "REJECTED"
    ).length;

    return NextResponse.json({ matches, highConfidenceCount });
  } catch (error) {
    console.error("GET /api/matches error:", error);
    return NextResponse.json(
      { error: "Failed to fetch matches" },
      { status: 500 }
    );
  }
}
