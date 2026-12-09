export const CAMPUS_ZONES = [
  "Library",
  "Student Center",
  "Main Auditorium",
  "Cafeteria",
  "Sports Complex",
] as const;

export type CampusZone = (typeof CAMPUS_ZONES)[number];

export type ReportType = "LOST" | "FOUND";

export type ReportStatus =
  | "OPEN"
  | "MATCHED"
  | "VERIFIED"
  | "READY_FOR_PICKUP"
  | "RETURNED";

export type MatchStatus =
  | "CANDIDATE"
  | "VERIFYING"
  | "VERIFIED"
  | "ESCALATED_TO_DESK"
  | "REJECTED";

export type VerificationDecision =
  | "IN_PROGRESS"
  | "VERIFIED"
  | "ESCALATED_TO_DESK"
  | "REJECTED";

export interface PublicItemReport {
  id: string;
  type: ReportType;
  status: ReportStatus;
  title: string;
  description: string;
  zone: string;
  occurredAt: string;
  reporterName: string;
  imageData: string | null;
  imageRedacted: boolean;
  category: string;
  brand: string;
  colors: string[];
  distinguishingFeatures: string[];
  hasSensitiveInfo: boolean;
  aiSummary: string;
  aiSource: string;
  createdAt: string;
}

export interface ChatMessage {
  role: "assistant" | "user";
  content: string;
  timestamp: string;
}

export interface ClaimTimelineEvent {
  stage: string;
  timestamp: string;
  note: string;
}

export interface ClaimPassDTO {
  id: string;
  matchId: string;
  claimToken: string;
  qrPayload: string;
  pickupDesk: string;
  deskHours: string;
  handoffInstructions: string;
  currentStage: string;
  timeline: ClaimTimelineEvent[];
  createdAt: string;
}

export interface VerificationSessionDTO {
  id: string;
  matchId: string;
  questions: string[];
  messages: ChatMessage[];
  verificationConfidence: number;
  decision: VerificationDecision;
  decisionReason: string;
  turnCount: number;
}

export interface MatchCandidateDTO {
  id: string;
  lostItemId: string;
  foundItemId: string;
  matchScore: number;
  semanticScore: number;
  spatioTemporalScore: number;
  matchReason: string;
  status: MatchStatus;
  createdAt: string;
  lostItem: PublicItemReport;
  foundItem: PublicItemReport;
  verificationSession: VerificationSessionDTO | null;
  claimPass: ClaimPassDTO | null;
}

export interface AgentLogDTO {
  id: string;
  agentName: string;
  action: string;
  status: string;
  summary: string;
  metadata: Record<string, unknown>;
  relatedReportId: string | null;
  relatedMatchId: string | null;
  createdAt: string;
}
