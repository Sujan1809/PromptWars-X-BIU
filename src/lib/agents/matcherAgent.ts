import { Type } from "@google/genai";
import type { ItemReport } from "@prisma/client";
import { prisma } from "../prisma";
import {
  GEMINI_MODEL,
  cosineSimilarity,
  getCachedTextEmbedding,
  getGenAIClient,
  parseRasterImageDataUrl,
} from "../gemini";
import { computeSpatioTemporalScore } from "../spatialTemporal";
import { safeJsonParse } from "../redaction";
import { logAgentEvent } from "../agentLogger";

export interface MatchEvaluation {
  candidateId: string;
  semanticScore: number;
  matchReason: string;
}

const TOKEN_SYNONYMS: Record<string, string[]> = {
  laptop: ["macbook", "notebook", "computer", "silver"],
  macbook: ["laptop", "apple", "silver"],
  bottle: ["hydroflask", "flask", "thermos", "tumbler", "water"],
  hydroflask: ["bottle", "water", "insulated", "steel"],
  id: ["card", "student", "lanyard", "badge", "metro"],
  wallet: ["cardholder", "leather", "purse", "card"],
  cardholder: ["wallet", "leather", "cognac", "tan", "brown"],
  headphones: ["sony", "wh-1000xm5", "over-ear", "earbuds", "case"],
  navy: ["blue", "dark"],
  cognac: ["brown", "tan", "leather"],
  tan: ["brown", "cognac", "leather"],
};

function tokenize(text: string): Set<string> {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const expanded = new Set<string>(raw);
  for (const token of raw) {
    const syns = TOKEN_SYNONYMS[token];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return expanded;
}

function buildEmbeddingText(report: ItemReport): string {
  return `${report.category} | ${report.brand} | ${report.title} | ${report.description} | ${report.colorsJson} | ${report.distinguishingFeaturesJson}`;
}

/**
 * Deterministic token + attribute similarity fallback used when Gemini is unavailable
 * or for fast offline unit testing.
 */
export function fallbackSemanticCompare(
  source: ItemReport,
  target: ItemReport
): { semanticScore: number; matchReason: string } {
  const srcTokens = tokenize(buildEmbeddingText(source));
  const tgtTokens = tokenize(buildEmbeddingText(target));

  let overlap = 0;
  for (const t of srcTokens) {
    if (tgtTokens.has(t)) overlap++;
  }
  const unionSize = new Set([...srcTokens, ...tgtTokens]).size || 1;
  const jaccard = overlap / unionSize;

  const sameCategory =
    source.category.toLowerCase() === target.category.toLowerCase();
  const sameBrand =
    source.brand !== "Unbranded / Unknown" &&
    source.brand.toLowerCase() === target.brand.toLowerCase();

  const srcColors = safeJsonParse<string[]>(source.colorsJson, []);
  const tgtColors = safeJsonParse<string[]>(target.colorsJson, []);
  const colorOverlap = srcColors.some((c) =>
    tgtColors.some((tc) => tc.toLowerCase() === c.toLowerCase())
  );

  let score = Math.round(jaccard * 140);
  if (sameCategory) score += 28;
  if (sameBrand) score += 16;
  if (colorOverlap) score += 12;
  score = Math.max(5, Math.min(97, score));

  const reasons: string[] = [];
  if (sameCategory) reasons.push(`matching category (${source.category})`);
  if (sameBrand) reasons.push(`same brand (${source.brand})`);
  if (colorOverlap) reasons.push("matching color profile");
  if (overlap >= 4) reasons.push("strong attribute & feature overlap");

  const matchReason =
    reasons.length > 0
      ? `Aligned on ${reasons.join(", ")}.`
      : `Low visual/attribute similarity between ${source.category} and ${target.category}.`;

  return { semanticScore: score, matchReason };
}

/**
 * Computes combined Gemini embedding + Structured Output semantic comparison
 * across open opposite-type candidates.
 */
async function geminiSemanticBatchCompare(
  source: ItemReport,
  candidates: ItemReport[]
): Promise<{ results: MatchEvaluation[]; usedFallback: boolean }> {
  const ai = getGenAIClient();
  if (!ai || candidates.length === 0) {
    return {
      results: candidates.map((c) => ({
        candidateId: c.id,
        ...fallbackSemanticCompare(source, c),
      })),
      usedFallback: true,
    };
  }

  try {
    // Compute cached Gemini embeddings for vector similarity signal
    const sourceVec = await getCachedTextEmbedding(buildEmbeddingText(source));
    const embeddingScores = new Map<string, number>();
    if (sourceVec) {
      await Promise.all(
        candidates.map(async (c) => {
          const vec = await getCachedTextEmbedding(buildEmbeddingText(c));
          if (vec) {
            embeddingScores.set(c.id, Math.round(cosineSimilarity(sourceVec, vec) * 100));
          }
        })
      );
    }

    const sourceSummary = {
      id: source.id,
      type: source.type,
      title: source.title,
      description: source.description,
      category: source.category,
      brand: source.brand,
      colors: safeJsonParse<string[]>(source.colorsJson, []),
      features: safeJsonParse<string[]>(source.distinguishingFeaturesJson, []),
      zone: source.zone,
    };

    const candidateSummaries = candidates.map((c) => ({
      id: c.id,
      type: c.type,
      title: c.title,
      description: c.description,
      category: c.category,
      brand: c.brand,
      colors: safeJsonParse<string[]>(c.colorsJson, []),
      features: safeJsonParse<string[]>(c.distinguishingFeaturesJson, []),
      zone: c.zone,
      embeddingSimilarityHint: embeddingScores.get(c.id) ?? null,
    }));

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [
      {
        text: `You are the Autonomous Matcher Agent for a campus Lost & Found app.
Compare the TARGET report against each CANDIDATE opposite-type report based on visual/semantic item attributes (category, brand, colors, distinguishing features, description). Do NOT score location/time heavily here because spatio-temporal scoring is fused separately.

TARGET REPORT:
${JSON.stringify(sourceSummary, null, 2)}

CANDIDATES:
${JSON.stringify(candidateSummaries, null, 2)}

Return an array with one object per candidate containing:
- candidateId (exact id from CANDIDATES)
- semanticScore (integer 0 to 100)
- matchReason (concise 1-sentence explanation comparing visual/semantic traits, without revealing sensitive ID numbers).`,
      },
    ];

    const sourceImg = parseRasterImageDataUrl(source.imageData);
    if (sourceImg) parts.push(sourceImg);

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              candidateId: { type: Type.STRING },
              semanticScore: { type: Type.INTEGER },
              matchReason: { type: Type.STRING },
            },
            required: ["candidateId", "semanticScore", "matchReason"],
          },
        },
      },
    });

    if (!response.text) {
      throw new Error("Empty matcher response");
    }

    const parsed = JSON.parse(response.text) as MatchEvaluation[];
    const blended = parsed.map((item) => {
      const emb = embeddingScores.get(item.candidateId);
      const semanticScore =
        typeof emb === "number"
          ? Math.round(item.semanticScore * 0.75 + emb * 0.25)
          : item.semanticScore;
      return { ...item, semanticScore };
    });

    return { results: blended, usedFallback: false };
  } catch (error) {
    console.error("MatcherAgent Gemini error, using fallback:", error);
    return {
      results: candidates.map((c) => ({
        candidateId: c.id,
        ...fallbackSemanticCompare(source, c),
      })),
      usedFallback: true,
    };
  }
}

/**
 * Autonomous Matcher Agent pipeline triggered on every newly submitted report.
 * Fuses semantic/embedding similarity (70%) with spatio-temporal proximity (30%)
 * and persists candidate matches for verification and staff review.
 */
export async function runMatcherAgentForReport(newReport: ItemReport) {
  const oppositeType = newReport.type === "LOST" ? "FOUND" : "LOST";
  const oppositeReports = await prisma.itemReport.findMany({
    where: {
      type: oppositeType,
      status: { not: "RETURNED" },
    },
    orderBy: { createdAt: "desc" },
    take: 15,
  });

  if (oppositeReports.length === 0) {
    await logAgentEvent({
      agentName: "MatcherAgent",
      action: "SCAN_CANDIDATES",
      status: "SUCCESS",
      summary: `No open ${oppositeType} reports to compare against "${newReport.title}".`,
      relatedReportId: newReport.id,
    });
    return [];
  }

  const { results, usedFallback } = await geminiSemanticBatchCompare(
    newReport,
    oppositeReports
  );

  const createdMatches = [];

  for (const candidate of oppositeReports) {
    const evalHit = results.find((r) => r.candidateId === candidate.id);
    const semanticScore = evalHit
      ? Math.max(0, Math.min(100, Math.round(evalHit.semanticScore)))
      : fallbackSemanticCompare(newReport, candidate).semanticScore;

    const lostItem = newReport.type === "LOST" ? newReport : candidate;
    const foundItem = newReport.type === "FOUND" ? newReport : candidate;

    const spatio = computeSpatioTemporalScore(
      lostItem.zone,
      foundItem.zone,
      lostItem.occurredAt,
      foundItem.occurredAt
    );

    const combinedScore = Math.max(
      0,
      Math.min(100, Math.round(semanticScore * 0.7 + spatio.score * 0.3))
    );

    if (combinedScore < 35) continue;

    const baseReason =
      evalHit?.matchReason ??
      fallbackSemanticCompare(newReport, candidate).matchReason;
    const fullReason = `${baseReason} ${spatio.explanation}`;

    const upserted = await prisma.matchCandidate.upsert({
      where: {
        lostItemId_foundItemId: {
          lostItemId: lostItem.id,
          foundItemId: foundItem.id,
        },
      },
      update: {
        matchScore: combinedScore,
        semanticScore,
        spatioTemporalScore: spatio.score,
        matchReason: fullReason,
      },
      create: {
        lostItemId: lostItem.id,
        foundItemId: foundItem.id,
        matchScore: combinedScore,
        semanticScore,
        spatioTemporalScore: spatio.score,
        matchReason: fullReason,
        status: "CANDIDATE",
      },
    });

    if (combinedScore >= 65) {
      await prisma.itemReport.updateMany({
        where: {
          id: { in: [lostItem.id, foundItem.id] },
          status: "OPEN",
        },
        data: { status: "MATCHED" },
      });
    }

    createdMatches.push(upserted);
  }

  await logAgentEvent({
    agentName: "MatcherAgent",
    action: "MATCH_PIPELINE",
    status: usedFallback ? "FALLBACK" : "SUCCESS",
    summary: `Compared "${newReport.title}" against ${oppositeReports.length} ${oppositeType} items; found ${createdMatches.filter((m) => m.matchScore >= 65).length} high-confidence (>=65%) matches.`,
    metadata: {
      evaluatedCount: oppositeReports.length,
      storedCandidates: createdMatches.length,
      highConfidenceCount: createdMatches.filter((m) => m.matchScore >= 65).length,
    },
    relatedReportId: newReport.id,
  });

  return createdMatches;
}
