import { Type } from "@google/genai";
import { prisma } from "../prisma";
import { GEMINI_MODEL, getGenAIClient } from "../gemini";
import { safeJsonParse } from "../redaction";
import { logAgentEvent } from "../agentLogger";
import { issueClaimPass } from "./coordinatorAgent";
import type { ChatMessage, VerificationDecision } from "../types";

function generateFallbackQuestions(
  title: string,
  category: string,
  privateDetails: string
): string[] {
  const lower = privateDetails.toLowerCase();
  const questions: string[] = [];

  if (lower.includes("id") || lower.includes("4829") || lower.includes("name")) {
    questions.push(
      "What name and last 4 digits appear on the campus ID card?"
    );
  }
  if (
    lower.includes("metro") ||
    lower.includes("tucked") ||
    lower.includes("dining") ||
    lower.includes("card")
  ) {
    questions.push(
      "Is there another card or pass tucked inside or behind the main item? Describe its color or type."
    );
  }
  if (lower.includes("sticker") || lower.includes("hack") || lower.includes("lab")) {
    questions.push(
      "Can you name any specific stickers on the item and roughly where they are placed?"
    );
  }
  if (lower.includes("dent") || lower.includes("scratch") || lower.includes("scuff")) {
    questions.push(
      "Where is the main dent or scratch located on this item?"
    );
  }
  if (
    lower.includes("initials") ||
    lower.includes("a.k.") ||
    lower.includes("j.r.") ||
    lower.includes("embossed")
  ) {
    questions.push(
      "Are there any initials, engraving, or personal markings written on it?"
    );
  }
  if (
    lower.includes("zipper") ||
    lower.includes("paracord") ||
    lower.includes("cable") ||
    lower.includes("usb")
  ) {
    questions.push(
      "Describe any accessory, zipper pull, or cable kept inside or attached to the case."
    );
  }
  if (lower.includes("stamp") || lower.includes("coffee") || lower.includes("receipt")) {
    questions.push(
      "What paper card or receipt is folded inside, and any notable detail on it?"
    );
  }

  if (questions.length < 2) {
    questions.push(
      `What unique visual mark, sticker, or hidden detail distinguishes your ${category.toLowerCase()} ("${title}")?`,
      "What specific item, accessory, or code is inside or attached to it that wasn't listed publicly?"
    );
  }

  return questions.slice(0, 3);
}

function evaluateFallbackAnswers(
  privateDetails: string,
  allUserAnswers: string,
  turnCount: number
): {
  confidence: number;
  decision: VerificationDecision;
  reply: string;
  reason: string;
} {
  const secretTokens = privateDetails
    .toLowerCase()
    .replace(/[^a-z0-9.\s-]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        ![
          "with",
          "the",
          "and",
          "near",
          "for",
          "from",
          "that",
          "this",
          "inside",
          "behind",
          "small",
          "corner",
          "report",
          "finder",
          "note",
          "verify",
        ].includes(w)
    );

  const uniqueSecrets = [...new Set(secretTokens)];
  const answerLower = allUserAnswers.toLowerCase();

  let matched = 0;
  for (const token of uniqueSecrets) {
    if (answerLower.includes(token)) {
      matched++;
    }
  }

  const digitMatches = privateDetails.match(/\d{3,4}/g) ?? [];
  const hitDigit = digitMatches.some((d) => answerLower.includes(d));

  const ratio =
    uniqueSecrets.length > 0 ? matched / Math.min(uniqueSecrets.length, 6) : 0;
  let confidence = Math.round(Math.min(96, ratio * 85 + (hitDigit ? 22 : 0)));
  if (matched >= 3 || (hitDigit && matched >= 2)) {
    confidence = Math.max(confidence, 84);
  } else if (matched === 0 && answerLower.trim().length < 12) {
    confidence = 22;
  } else if (matched >= 1 && confidence < 52) {
    confidence = 56;
  }

  if (confidence >= 75) {
    return {
      confidence,
      decision: "VERIFIED",
      reply:
        "Ownership verified! Your details match the hidden intake traits. I've notified the Recovery Coordinator Agent to generate your Claim Pass QR code and pickup instructions.",
      reason: `Matched ${matched} key private verification traits (${confidence}% confidence).`,
    };
  }

  if (turnCount < 2 && confidence >= 35) {
    return {
      confidence,
      decision: "IN_PROGRESS",
      reply:
        "Thanks — some details partially align, but I need a bit more specificity to confirm ownership. Could you provide exact text, numbers, sticker names, or markings hidden on the item?",
      reason: `Partial match (${confidence}% confidence); requesting clarification.`,
    };
  }

  if (confidence >= 45) {
    return {
      confidence,
      decision: "ESCALATED_TO_DESK",
      reply:
        "Your answers show partial alignment (borderline confidence), so I'm escalating this claim to the Campus Lost & Found Desk for quick human review.",
      reason: `Borderline verification confidence (${confidence}%); escalated to staff desk.`,
    };
  }

  return {
    confidence,
    decision: "REJECTED",
    reply:
      "The details provided do not match the private verification traits recorded for this found item. The claim has been marked as Rejected.",
    reason: `Insufficient match against private details (${confidence}% confidence).`,
  };
}

/**
 * Initializes an interactive ownership verification chat for a candidate match
 * by generating 2–3 secret-safe questions from hidden `privateVerificationDetails`.
 */
export async function startVerificationSession(matchId: string) {
  const existing = await prisma.verificationSession.findUnique({
    where: { matchId },
  });
  if (existing) {
    return existing;
  }

  const match = await prisma.matchCandidate.findUnique({
    where: { id: matchId },
    include: { lostItem: true, foundItem: true },
  });
  if (!match) {
    throw new Error("Match candidate not found");
  }

  let questions: string[] = [];
  let openingIntro = "";
  let usedFallback = false;

  const ai = getGenAIClient();
  if (!ai) {
    usedFallback = true;
    questions = generateFallbackQuestions(
      match.foundItem.title,
      match.foundItem.category,
      match.foundItem.privateVerificationDetails
    );
    openingIntro = `Hi! I'm the Ownership Verifier Agent. To protect the owner's privacy, please answer these ${questions.length} verification questions about "${match.foundItem.title}":`;
  } else {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are the Interactive Ownership Verifier Agent for a campus Lost & Found system.
Generate 2 to 3 targeted ownership verification questions for the claimant based on the found item's SECRET private verification details.

CRITICAL SECURITY RULE:
- NEVER reveal, quote, or hint at the secret answers in the questions or opening message!
- Ask open-ended questions whose answers only the true owner would know.

Item Title: ${match.foundItem.title}
Category: ${match.foundItem.category}
Zone Found: ${match.foundItem.zone}
SECRET Private Verification Details (DO NOT LEAK): ${match.foundItem.privateVerificationDetails}`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              openingIntro: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ["openingIntro", "questions"],
          },
        },
      });

      if (!response.text) throw new Error("Empty verifier start response");
      const parsed = JSON.parse(response.text) as {
        openingIntro: string;
        questions: string[];
      };
      questions = parsed.questions.slice(0, 3);
      openingIntro = parsed.openingIntro;
    } catch (error) {
      console.error("VerifierAgent start error, using fallback:", error);
      usedFallback = true;
      questions = generateFallbackQuestions(
        match.foundItem.title,
        match.foundItem.category,
        match.foundItem.privateVerificationDetails
      );
      openingIntro = `Hi! I'm the Ownership Verifier Agent. Please answer these ${questions.length} questions to verify ownership of "${match.foundItem.title}":`;
    }
  }

  const numberedQuestions = questions
    .map((q, idx) => `${idx + 1}. ${q}`)
    .join("\n");
  const initialMessage: ChatMessage = {
    role: "assistant",
    content: `${openingIntro}\n\n${numberedQuestions}`,
    timestamp: new Date().toISOString(),
  };

  const session = await prisma.verificationSession.create({
    data: {
      matchId,
      questionsJson: JSON.stringify(questions),
      messagesJson: JSON.stringify([initialMessage]),
      verificationConfidence: 0,
      decision: "IN_PROGRESS",
      decisionReason: "",
      turnCount: 0,
    },
  });

  await prisma.matchCandidate.update({
    where: { id: matchId },
    data: { status: "VERIFYING" },
  });

  await logAgentEvent({
    agentName: "VerifierAgent",
    action: "GENERATE_CHALLENGE",
    status: usedFallback ? "FALLBACK" : "SUCCESS",
    summary: `Generated ${questions.length} secret-safe ownership verification questions for match ${matchId.slice(-6)}.`,
    metadata: { questionCount: questions.length },
    relatedMatchId: matchId,
  });

  return session;
}

/**
 * Evaluates a claimant's multi-turn verification answer against hidden ground-truth traits,
 * transitioning to `VERIFIED` (issuing a Claim Pass), `ESCALATED_TO_DESK`, or `REJECTED`.
 */
export async function evaluateVerificationTurn(
  matchId: string,
  userMessageText: string
) {
  const match = await prisma.matchCandidate.findUnique({
    where: { id: matchId },
    include: {
      lostItem: true,
      foundItem: true,
      verificationSession: true,
    },
  });

  if (!match || !match.verificationSession) {
    throw new Error("Verification session not found");
  }

  const session = match.verificationSession;
  if (session.decision !== "IN_PROGRESS") {
    return { session, claimPass: null };
  }

  const messages = safeJsonParse<ChatMessage[]>(session.messagesJson, []);
  const userMsg: ChatMessage = {
    role: "user",
    content: userMessageText.trim(),
    timestamp: new Date().toISOString(),
  };
  const updatedMessages = [...messages, userMsg];
  const nextTurnCount = session.turnCount + 1;

  const allUserAnswers = updatedMessages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" \n ");

  let confidence = 0;
  let decision: VerificationDecision = "IN_PROGRESS";
  let assistantReply = "";
  let decisionReason = "";
  let usedFallback = false;

  const ai = getGenAIClient();
  if (!ai) {
    usedFallback = true;
    const fb = evaluateFallbackAnswers(
      match.foundItem.privateVerificationDetails,
      allUserAnswers,
      nextTurnCount
    );
    confidence = fb.confidence;
    decision = fb.decision;
    assistantReply = fb.reply;
    decisionReason = fb.reason;
  } else {
    try {
      const questions = safeJsonParse<string[]>(session.questionsJson, []);
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are the Ownership Verifier Agent evaluating a claimant's answers.

SECRET GROUND TRUTH (NEVER REVEAL ANY UNMENTIONED DETAILS IN YOUR REPLY):
${match.foundItem.privateVerificationDetails}

QUESTIONS ASKED:
${JSON.stringify(questions)}

CONVERSATION TRANSCRIPT SO FAR:
${updatedMessages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n")}

Turn count: ${nextTurnCount} (max 3 turns before final decision).

Scoring & Decision Rubric:
- verificationConfidence: integer 0-100 measuring how accurately the claimant's answers match the SECRET GROUND TRUTH.
- If verificationConfidence >= 75: decision MUST be "VERIFIED".
- If verificationConfidence is 45-74: if turnCount < 2, decision may be "IN_PROGRESS" to ask 1 clarifying follow-up question; otherwise decision MUST be "ESCALATED_TO_DESK".
- If verificationConfidence < 45: if turnCount < 2, decision may be "IN_PROGRESS" to give one chance for specific details; otherwise decision MUST be "REJECTED".
- Keep assistantReply concise, helpful, and strictly non-leaking.`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verificationConfidence: { type: Type.INTEGER },
              decision: {
                type: Type.STRING,
                enum: ["IN_PROGRESS", "VERIFIED", "ESCALATED_TO_DESK", "REJECTED"],
              },
              assistantReply: { type: Type.STRING },
              decisionReason: { type: Type.STRING },
            },
            required: [
              "verificationConfidence",
              "decision",
              "assistantReply",
              "decisionReason",
            ],
          },
        },
      });

      if (!response.text) throw new Error("Empty evaluation response");
      const parsed = JSON.parse(response.text) as {
        verificationConfidence: number;
        decision: VerificationDecision;
        assistantReply: string;
        decisionReason: string;
      };

      confidence = Math.max(
        0,
        Math.min(100, Math.round(parsed.verificationConfidence))
      );
      decision = parsed.decision;
      if (confidence >= 75) decision = "VERIFIED";
      else if (nextTurnCount >= 2 && decision === "IN_PROGRESS") {
        decision = confidence >= 45 ? "ESCALATED_TO_DESK" : "REJECTED";
      }
      assistantReply = parsed.assistantReply;
      decisionReason = parsed.decisionReason;
    } catch (error) {
      console.error("VerifierAgent eval error, using fallback:", error);
      usedFallback = true;
      const fb = evaluateFallbackAnswers(
        match.foundItem.privateVerificationDetails,
        allUserAnswers,
        nextTurnCount
      );
      confidence = fb.confidence;
      decision = fb.decision;
      assistantReply = fb.reply;
      decisionReason = fb.reason;
    }
  }

  const finalMessages: ChatMessage[] = [
    ...updatedMessages,
    {
      role: "assistant",
      content: assistantReply,
      timestamp: new Date().toISOString(),
    },
  ];

  const updatedSession = await prisma.verificationSession.update({
    where: { id: session.id },
    data: {
      messagesJson: JSON.stringify(finalMessages),
      verificationConfidence: confidence,
      decision,
      decisionReason,
      turnCount: nextTurnCount,
    },
  });

  if (decision !== "IN_PROGRESS") {
    await prisma.matchCandidate.update({
      where: { id: matchId },
      data: { status: decision },
    });
  }

  await logAgentEvent({
    agentName: "VerifierAgent",
    action: `EVALUATE_TURN_${nextTurnCount}`,
    status: usedFallback
      ? "FALLBACK"
      : decision === "ESCALATED_TO_DESK"
        ? "WARNING"
        : "SUCCESS",
    summary: `Turn ${nextTurnCount} evaluation -> ${decision} (${confidence}% confidence). ${decisionReason}`,
    metadata: { confidence, decision, turnCount: nextTurnCount },
    relatedMatchId: matchId,
  });

  let claimPass = null;
  if (decision === "VERIFIED") {
    claimPass = await issueClaimPass(matchId);
  }

  return { session: updatedSession, claimPass };
}
