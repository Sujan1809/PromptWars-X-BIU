import { prisma } from "../prisma";
import { safeJsonParse } from "../redaction";
import { logAgentEvent } from "../agentLogger";
import type { ClaimTimelineEvent } from "../types";

const ZONE_DESK_MAP: Record<
  string,
  { desk: string; hours: string; instructions: string }
> = {
  Library: {
    desk: "Main Library — Ground Floor Security & Info Desk",
    hours: "Daily 08:00 AM – 10:00 PM",
    instructions:
      "Present your Claim Pass QR code and photo ID at the Library North Lobby reception counter.",
  },
  "Student Center": {
    desk: "Student Center — Room 104 Campus Safety Hub",
    hours: "Mon–Sat 07:30 AM – 11:00 PM",
    instructions:
      "Check in at the Student Center ground-floor Lost & Found kiosk next to the main atrium.",
  },
  "Main Auditorium": {
    desk: "Main Auditorium — Box Office & Campus Patrol Booth",
    hours: "Daily 09:00 AM – 09:00 PM",
    instructions:
      "Meet the event duty officer at the Main Auditorium west foyer desk with your Claim Token.",
  },
  Cafeteria: {
    desk: "Central Dining Hall — Manager & Safety Counter",
    hours: "Daily 07:00 AM – 09:30 PM",
    instructions:
      "Show this digital Claim Pass to the dining hall supervisor near the main entrance.",
  },
  "Sports Complex": {
    desk: "Sports Complex — Front Check-In & Locker Desk",
    hours: "Daily 06:30 AM – 10:30 PM",
    instructions:
      "Proceed to the Sports Complex membership counter and scan your Claim Pass QR token.",
  },
};

function getDeskForZone(zone: string) {
  return (
    ZONE_DESK_MAP[zone] ?? {
      desk: "Central Campus Security & Lost-and-Found Office",
      hours: "24/7 Campus Dispatch",
      instructions:
        "Present this Claim Pass QR code and valid student/staff ID to collect your item.",
    }
  );
}

function generateClaimToken(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FP-${code.slice(0, 3)}-${code.slice(3)}`;
}

/**
 * Generates a unique Digital Claim Pass (QR token + campus desk handoff details)
 * and logs the multi-stage recovery timeline for a verified match.
 */
export async function issueClaimPass(matchId: string) {
  const existing = await prisma.claimPass.findUnique({
    where: { matchId },
  });
  if (existing) return existing;

  const match = await prisma.matchCandidate.findUnique({
    where: { id: matchId },
    include: { lostItem: true, foundItem: true },
  });
  if (!match) {
    throw new Error("Match candidate not found for CoordinatorAgent");
  }

  const deskInfo = getDeskForZone(match.foundItem.zone);
  const claimToken = generateClaimToken();
  const nowIso = new Date().toISOString();

  const timeline: ClaimTimelineEvent[] = [
    {
      stage: "Reported",
      timestamp: match.foundItem.createdAt.toISOString(),
      note: `Found report logged in ${match.foundItem.zone}.`,
    },
    {
      stage: "Matched",
      timestamp: match.createdAt.toISOString(),
      note: `Autonomous Matcher linked lost & found items (${match.matchScore}% score).`,
    },
    {
      stage: "Verified",
      timestamp: nowIso,
      note: "Ownership Verifier Agent confirmed claimant ownership.",
    },
    {
      stage: "Ready for Pickup",
      timestamp: nowIso,
      note: `Claim Pass ${claimToken} issued for ${deskInfo.desk}.`,
    },
  ];

  const qrPayload = JSON.stringify({
    token: claimToken,
    matchId,
    item: match.foundItem.title,
    desk: deskInfo.desk,
    issuedAt: nowIso,
  });

  const claimPass = await prisma.claimPass.create({
    data: {
      matchId,
      claimToken,
      qrPayload,
      pickupDesk: deskInfo.desk,
      deskHours: deskInfo.hours,
      handoffInstructions: deskInfo.instructions,
      currentStage: "Ready for Pickup",
      timelineJson: JSON.stringify(timeline),
    },
  });

  await prisma.matchCandidate.update({
    where: { id: matchId },
    data: { status: "VERIFIED" },
  });

  await prisma.itemReport.updateMany({
    where: { id: { in: [match.lostItemId, match.foundItemId] } },
    data: { status: "READY_FOR_PICKUP" },
  });

  await logAgentEvent({
    agentName: "CoordinatorAgent",
    action: "ISSUE_CLAIM_PASS",
    status: "SUCCESS",
    summary: `Issued Claim Pass ${claimToken} for "${match.foundItem.title}" at ${deskInfo.desk}.`,
    metadata: { claimToken, pickupDesk: deskInfo.desk },
    relatedMatchId: matchId,
  });

  return claimPass;
}

/**
 * Transitions a Claim Pass to `Returned` and marks both linked reports as `RETURNED`.
 */
export async function markClaimReturned(claimPassId: string) {
  const claim = await prisma.claimPass.findUnique({
    where: { id: claimPassId },
    include: { match: true },
  });
  if (!claim) {
    throw new Error("Claim Pass not found");
  }

  if (claim.currentStage === "Returned") {
    return claim;
  }

  const timeline = safeJsonParse<ClaimTimelineEvent[]>(claim.timelineJson, []);
  timeline.push({
    stage: "Returned",
    timestamp: new Date().toISOString(),
    note: `Item handed off at ${claim.pickupDesk} using token ${claim.claimToken}.`,
  });

  const updated = await prisma.claimPass.update({
    where: { id: claimPassId },
    data: {
      currentStage: "Returned",
      timelineJson: JSON.stringify(timeline),
    },
  });

  await prisma.itemReport.updateMany({
    where: { id: { in: [claim.match.lostItemId, claim.match.foundItemId] } },
    data: { status: "RETURNED" },
  });

  await logAgentEvent({
    agentName: "CoordinatorAgent",
    action: "MARK_RETURNED",
    status: "SUCCESS",
    summary: `Claim Pass ${claim.claimToken} completed — item marked Returned.`,
    metadata: { claimToken: claim.claimToken },
    relatedMatchId: claim.matchId,
  });

  return updated;
}

/**
 * Allows campus staff on the Organizer Dashboard to approve or reject
 * an `ESCALATED_TO_DESK` borderline verification dispute.
 */
export async function resolveEscalatedMatch(
  matchId: string,
  resolution: "APPROVE" | "REJECT",
  staffNote?: string
) {
  const match = await prisma.matchCandidate.findUnique({
    where: { id: matchId },
    include: { verificationSession: true },
  });
  if (!match) {
    throw new Error("Match not found");
  }

  if (resolution === "APPROVE") {
    if (match.verificationSession) {
      await prisma.verificationSession.update({
        where: { id: match.verificationSession.id },
        data: {
          decision: "VERIFIED",
          verificationConfidence: Math.max(
            match.verificationSession.verificationConfidence,
            85
          ),
          decisionReason:
            staffNote?.trim() || "Approved by Campus Lost & Found Staff.",
        },
      });
    }

    const claimPass = await issueClaimPass(matchId);

    await logAgentEvent({
      agentName: "CoordinatorAgent",
      action: "STAFF_OVERRIDE_APPROVE",
      status: "SUCCESS",
      summary: `Staff approved escalated dispute for match ${matchId.slice(-6)} and issued Claim Pass ${claimPass.claimToken}.`,
      relatedMatchId: matchId,
    });

    return { status: "VERIFIED", claimPass };
  }

  await prisma.matchCandidate.update({
    where: { id: matchId },
    data: { status: "REJECTED" },
  });

  if (match.verificationSession) {
    await prisma.verificationSession.update({
      where: { id: match.verificationSession.id },
      data: {
        decision: "REJECTED",
        decisionReason:
          staffNote?.trim() || "Rejected by Campus Lost & Found Staff.",
      },
    });
  }

  await logAgentEvent({
    agentName: "CoordinatorAgent",
    action: "STAFF_OVERRIDE_REJECT",
    status: "WARNING",
    summary: `Staff rejected escalated dispute for match ${matchId.slice(-6)}.`,
    relatedMatchId: matchId,
  });

  return { status: "REJECTED", claimPass: null };
}
