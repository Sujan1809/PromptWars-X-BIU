import { beforeEach, describe, expect, it, vi } from "vitest";

interface MockReport {
  id: string;
  type: string;
  status: string;
  title: string;
  description: string;
  zone: string;
  occurredAt: Date;
  reporterName: string;
  reporterContact: string;
  imageData: string | null;
  category: string;
  brand: string;
  colorsJson: string;
  distinguishingFeaturesJson: string;
  privateVerificationDetails: string;
  hasSensitiveInfo: boolean;
  aiSummary: string;
  aiSource: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockMatch {
  id: string;
  lostItemId: string;
  foundItemId: string;
  matchScore: number;
  semanticScore: number;
  spatioTemporalScore: number;
  matchReason: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockSession {
  id: string;
  matchId: string;
  questionsJson: string;
  messagesJson: string;
  verificationConfidence: number;
  decision: string;
  decisionReason: string;
  turnCount: number;
  createdAt: Date;
  updatedAt: Date;
}

interface MockClaimPass {
  id: string;
  matchId: string;
  claimToken: string;
  qrPayload: string;
  pickupDesk: string;
  deskHours: string;
  handoffInstructions: string;
  currentStage: string;
  timelineJson: string;
  createdAt: Date;
  updatedAt: Date;
}

const store = {
  reports: [] as MockReport[],
  matches: [] as MockMatch[],
  sessions: [] as MockSession[],
  claims: [] as MockClaimPass[],
  logs: [] as Array<Record<string, unknown>>,
};

vi.mock("@/lib/gemini", () => ({
  GEMINI_MODEL: "gemini-2.5-flash",
  GEMINI_EMBEDDING_MODEL: "text-embedding-004",
  hasGeminiKey: () => false,
  getGenAIClient: () => null,
  parseRasterImageDataUrl: () => null,
  getCachedTextEmbedding: async () => null,
  cosineSimilarity: () => 0,
}));

vi.mock("@/lib/prisma", () => {
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${seq++}`;

  return {
    prisma: {
      itemReport: {
        findMany: async ({ where }: { where?: { type?: string } } = {}) => {
          return store.reports.filter(
            (r) => (!where?.type || r.type === where.type) && r.status !== "RETURNED"
          );
        },
        updateMany: async ({
          where,
          data,
        }: {
          where: { id: { in: string[] }; status?: string };
          data: { status: string };
        }) => {
          for (const r of store.reports) {
            if (
              where.id.in.includes(r.id) &&
              (!where.status || r.status === where.status)
            ) {
              r.status = data.status;
            }
          }
          return { count: where.id.in.length };
        },
      },
      matchCandidate: {
        upsert: async ({
          where,
          create,
          update,
        }: {
          where: { lostItemId_foundItemId: { lostItemId: string; foundItemId: string } };
          create: Omit<MockMatch, "id" | "createdAt" | "updatedAt">;
          update: Partial<MockMatch>;
        }) => {
          const existing = store.matches.find(
            (m) =>
              m.lostItemId === where.lostItemId_foundItemId.lostItemId &&
              m.foundItemId === where.lostItemId_foundItemId.foundItemId
          );
          if (existing) {
            Object.assign(existing, update, { updatedAt: new Date() });
            return existing;
          }
          const created: MockMatch = {
            id: nextId("match"),
            ...create,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          store.matches.push(created);
          return created;
        },
        findUnique: async ({
          where,
          include,
        }: {
          where: { id: string };
          include?: { lostItem?: boolean; foundItem?: boolean; verificationSession?: boolean };
        }) => {
          const match = store.matches.find((m) => m.id === where.id);
          if (!match) return null;
          return {
            ...match,
            ...(include?.lostItem
              ? { lostItem: store.reports.find((r) => r.id === match.lostItemId)! }
              : {}),
            ...(include?.foundItem
              ? { foundItem: store.reports.find((r) => r.id === match.foundItemId)! }
              : {}),
            ...(include?.verificationSession
              ? {
                  verificationSession:
                    store.sessions.find((s) => s.matchId === match.id) ?? null,
                }
              : {}),
          };
        },
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<MockMatch>;
        }) => {
          const match = store.matches.find((m) => m.id === where.id)!;
          Object.assign(match, data, { updatedAt: new Date() });
          return match;
        },
      },
      verificationSession: {
        findUnique: async ({ where }: { where: { matchId: string } }) =>
          store.sessions.find((s) => s.matchId === where.matchId) ?? null,
        create: async ({
          data,
        }: {
          data: Omit<MockSession, "id" | "createdAt" | "updatedAt">;
        }) => {
          const created: MockSession = {
            id: nextId("session"),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          store.sessions.push(created);
          return created;
        },
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<MockSession>;
        }) => {
          const session = store.sessions.find((s) => s.id === where.id)!;
          Object.assign(session, data, { updatedAt: new Date() });
          return session;
        },
      },
      claimPass: {
        findUnique: async ({
          where,
          include,
        }: {
          where: { id?: string; matchId?: string };
          include?: { match?: boolean };
        }) => {
          const claim = store.claims.find(
            (c) =>
              (where.id && c.id === where.id) ||
              (where.matchId && c.matchId === where.matchId)
          );
          if (!claim) return null;
          return {
            ...claim,
            ...(include?.match
              ? { match: store.matches.find((m) => m.id === claim.matchId)! }
              : {}),
          };
        },
        create: async ({
          data,
        }: {
          data: Omit<MockClaimPass, "id" | "createdAt" | "updatedAt">;
        }) => {
          const created: MockClaimPass = {
            id: nextId("claim"),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          store.claims.push(created);
          return created;
        },
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<MockClaimPass>;
        }) => {
          const claim = store.claims.find((c) => c.id === where.id)!;
          Object.assign(claim, data, { updatedAt: new Date() });
          return claim;
        },
      },
      agentLog: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          store.logs.push(data);
          return data;
        },
      },
    },
  };
});

import { runIntakeAgent } from "../agents/intakeAgent";
import { runMatcherAgentForReport } from "../agents/matcherAgent";
import {
  evaluateVerificationTurn,
  startVerificationSession,
} from "../agents/verifierAgent";
import { markClaimReturned } from "../agents/coordinatorAgent";

describe("end-to-end autonomous agent pipeline", () => {
  beforeEach(() => {
    store.reports = [];
    store.matches = [];
    store.sessions = [];
    store.claims = [];
    store.logs = [];
  });

  it("executes intake -> matcher -> verifier -> coordinator -> returned offline", async () => {
    const now = new Date("2026-12-09T10:00:00Z");

    // 1. Intake for LOST item
    const lostIntake = await runIntakeAgent({
      type: "LOST",
      title: "BIU Student ID card on blue lanyard",
      description: "Dropped my student ID card near the Library entrance",
      zone: "Library",
      occurredAt: now.toISOString(),
    });
    expect(lostIntake.category).toBe("ID & Cards");
    expect(lostIntake.has_sensitive_info).toBe(true);

    const lostReport: MockReport = {
      id: "rep_lost_1",
      type: "LOST",
      status: "OPEN",
      title: "BIU Student ID card on blue lanyard",
      description: "Dropped my student ID card near the Library entrance",
      zone: "Library",
      occurredAt: now,
      reporterName: "Maya Lin",
      reporterContact: "maya.lin@biu.edu",
      imageData: null,
      category: lostIntake.category,
      brand: lostIntake.brand,
      colorsJson: JSON.stringify(lostIntake.colors),
      distinguishingFeaturesJson: JSON.stringify(lostIntake.distinguishing_features),
      privateVerificationDetails: lostIntake.private_verification_details,
      hasSensitiveInfo: lostIntake.has_sensitive_info,
      aiSummary: lostIntake.public_summary,
      aiSource: lostIntake.aiSource,
      createdAt: now,
      updatedAt: now,
    };
    store.reports.push(lostReport);

    // 2. Intake for FOUND item
    const foundIntake = await runIntakeAgent({
      type: "FOUND",
      title: "Found BIU student ID card with blue lanyard",
      description: "Found student ID card by the Library kiosk",
      zone: "Library",
      occurredAt: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
      finderPrivateNotes: "Name Maya Lin, ID ends in 4829, teal MetroCard behind",
    });
    expect(foundIntake.has_sensitive_info).toBe(true);

    const foundReport: MockReport = {
      id: "rep_found_1",
      type: "FOUND",
      status: "OPEN",
      title: "Found BIU student ID card with blue lanyard",
      description: "Found student ID card by the Library kiosk",
      zone: "Library",
      occurredAt: new Date(now.getTime() + 60 * 60 * 1000),
      reporterName: "Library Desk",
      reporterContact: "library@biu.edu",
      imageData: null,
      category: foundIntake.category,
      brand: foundIntake.brand,
      colorsJson: JSON.stringify(foundIntake.colors),
      distinguishingFeaturesJson: JSON.stringify(
        foundIntake.distinguishing_features
      ),
      privateVerificationDetails: foundIntake.private_verification_details,
      hasSensitiveInfo: foundIntake.has_sensitive_info,
      aiSummary: foundIntake.public_summary,
      aiSource: foundIntake.aiSource,
      createdAt: now,
      updatedAt: now,
    };
    store.reports.push(foundReport);

    // 3. Autonomous Matcher
    const matches = await runMatcherAgentForReport(foundReport);
    expect(matches.length).toBe(1);
    expect(matches[0].matchScore).toBeGreaterThanOrEqual(65);
    expect(lostReport.status).toBe("MATCHED");

    // 4. Verifier Start & Turn Evaluation
    const session = await startVerificationSession(matches[0].id);
    expect(JSON.parse(session.questionsJson).length).toBeGreaterThanOrEqual(2);

    const verifiedResult = await evaluateVerificationTurn(
      matches[0].id,
      "Maya Lin, ID ends in 4829, teal MetroCard tucked behind"
    );
    expect(verifiedResult.session.decision).toBe("VERIFIED");
    expect(verifiedResult.session.verificationConfidence).toBeGreaterThanOrEqual(75);
    expect(verifiedResult.claimPass).not.toBeNull();
    expect(verifiedResult.claimPass!.claimToken).toMatch(/^FP-/);
    expect(verifiedResult.claimPass!.currentStage).toBe("Ready for Pickup");

    // 5. Coordinator Return Completion
    const returned = await markClaimReturned(verifiedResult.claimPass!.id);
    expect(returned.currentStage).toBe("Returned");
    expect(lostReport.status).toBe("RETURNED");
    expect(foundReport.status).toBe("RETURNED");
    expect(store.logs.length).toBeGreaterThanOrEqual(5);
  });
});
