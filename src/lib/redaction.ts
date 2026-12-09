import type {
  ClaimPass,
  ItemReport,
  MatchCandidate,
  VerificationSession,
} from "@prisma/client";
import type {
  ClaimPassDTO,
  ClaimTimelineEvent,
  MatchCandidateDTO,
  MatchStatus,
  PublicItemReport,
  ReportStatus,
  ReportType,
  VerificationDecision,
  VerificationSessionDTO,
} from "./types";

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function toPublicItemReport(
  report: ItemReport,
  options?: { revealSensitive?: boolean }
): PublicItemReport {
  const imageRedacted = Boolean(
    report.type === "FOUND" &&
      report.hasSensitiveInfo &&
      !options?.revealSensitive
  );

  return {
    id: report.id,
    type: report.type as ReportType,
    status: report.status as ReportStatus,
    title: report.title,
    description: report.description,
    zone: report.zone,
    occurredAt: report.occurredAt.toISOString(),
    reporterName: report.reporterName,
    imageData: report.imageData,
    imageRedacted,
    category: report.category,
    brand: report.brand,
    colors: safeJsonParse<string[]>(report.colorsJson, []),
    distinguishingFeatures: safeJsonParse<string[]>(
      report.distinguishingFeaturesJson,
      []
    ),
    hasSensitiveInfo: report.hasSensitiveInfo,
    aiSummary: report.aiSummary,
    aiSource: report.aiSource,
    createdAt: report.createdAt.toISOString(),
  };
}

export function toVerificationSessionDTO(
  session: VerificationSession | null | undefined
): VerificationSessionDTO | null {
  if (!session) return null;
  return {
    id: session.id,
    matchId: session.matchId,
    questions: safeJsonParse<string[]>(session.questionsJson, []),
    messages: safeJsonParse(session.messagesJson, []),
    verificationConfidence: session.verificationConfidence,
    decision: session.decision as VerificationDecision,
    decisionReason: session.decisionReason,
    turnCount: session.turnCount,
  };
}

export function toClaimPassDTO(
  claim: ClaimPass | null | undefined
): ClaimPassDTO | null {
  if (!claim) return null;
  return {
    id: claim.id,
    matchId: claim.matchId,
    claimToken: claim.claimToken,
    qrPayload: claim.qrPayload,
    pickupDesk: claim.pickupDesk,
    deskHours: claim.deskHours,
    handoffInstructions: claim.handoffInstructions,
    currentStage: claim.currentStage,
    timeline: safeJsonParse<ClaimTimelineEvent[]>(claim.timelineJson, []),
    createdAt: claim.createdAt.toISOString(),
  };
}

export function toMatchCandidateDTO(
  match: MatchCandidate & {
    lostItem: ItemReport;
    foundItem: ItemReport;
    verificationSession?: VerificationSession | null;
    claimPass?: ClaimPass | null;
  }
): MatchCandidateDTO {
  const isVerified =
    match.status === "VERIFIED" || Boolean(match.claimPass);

  return {
    id: match.id,
    lostItemId: match.lostItemId,
    foundItemId: match.foundItemId,
    matchScore: match.matchScore,
    semanticScore: match.semanticScore,
    spatioTemporalScore: match.spatioTemporalScore,
    matchReason: match.matchReason,
    status: match.status as MatchStatus,
    createdAt: match.createdAt.toISOString(),
    lostItem: toPublicItemReport(match.lostItem, { revealSensitive: true }),
    foundItem: toPublicItemReport(match.foundItem, {
      revealSensitive: isVerified,
    }),
    verificationSession: toVerificationSessionDTO(match.verificationSession),
    claimPass: toClaimPassDTO(match.claimPass),
  };
}
