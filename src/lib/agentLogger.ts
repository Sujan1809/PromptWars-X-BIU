import { prisma } from "./prisma";

export type AgentName =
  | "IntakeAgent"
  | "MatcherAgent"
  | "VerifierAgent"
  | "CoordinatorAgent";

export async function logAgentEvent(params: {
  agentName: AgentName;
  action: string;
  status: "SUCCESS" | "FALLBACK" | "WARNING";
  summary: string;
  metadata?: Record<string, unknown>;
  relatedReportId?: string;
  relatedMatchId?: string;
}) {
  try {
    return await prisma.agentLog.create({
      data: {
        agentName: params.agentName,
        action: params.action,
        status: params.status,
        summary: params.summary,
        metadataJson: JSON.stringify(params.metadata ?? {}),
        relatedReportId: params.relatedReportId ?? null,
        relatedMatchId: params.relatedMatchId ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to write AgentLog:", err);
    return null;
  }
}
