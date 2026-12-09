import { Type } from "@google/genai";
import { TtlCache } from "../cache";
import { GEMINI_MODEL, getGenAIClient, parseRasterImageDataUrl } from "../gemini";
import { logAgentEvent } from "../agentLogger";

export interface IntakeInput {
  type: "LOST" | "FOUND";
  title: string;
  description: string;
  zone: string;
  occurredAt: string;
  imageData?: string | null;
  finderPrivateNotes?: string;
}

export interface IntakeExtraction {
  category: string;
  brand: string;
  colors: string[];
  distinguishing_features: string[];
  private_verification_details: string;
  has_sensitive_info: boolean;
  public_summary: string;
  aiSource: "gemini" | "fallback";
}

const intakeCache = new TtlCache<IntakeExtraction>(150, 15 * 60 * 1000);

const KNOWN_COLORS = [
  "black",
  "white",
  "silver",
  "gray",
  "grey",
  "blue",
  "navy",
  "teal",
  "red",
  "green",
  "yellow",
  "purple",
  "brown",
  "tan",
  "cognac",
  "gold",
  "pink",
  "orange",
];

const SENSITIVE_KEYWORDS = [
  "id card",
  "student id",
  "passport",
  "driver",
  "license",
  "credit card",
  "debit card",
  "bank card",
  "wallet",
  "cardholder",
  "ssn",
  "metrocard",
  "metro card",
  "badge",
  "keycard",
  "unlocked phone",
  "screen",
];

const CATEGORY_RULES: Array<{ category: string; keywords: string[] }> = [
  { category: "ID & Cards", keywords: ["id", "card", "badge", "lanyard", "passport", "license"] },
  { category: "Electronics", keywords: ["laptop", "macbook", "phone", "iphone", "ipad", "tablet", "headphone", "airpods", "earbud", "charger", "camera"] },
  { category: "Wallet & Cash", keywords: ["wallet", "cardholder", "purse", "pouch"] },
  { category: "Drinkware", keywords: ["bottle", "hydroflask", "flask", "tumbler", "mug", "thermos"] },
  { category: "Bags & Accessories", keywords: ["backpack", "bag", "tote", "keys", "keychain", "glasses", "sunglasses", "watch"] },
];

const BRAND_LIST = [
  "Apple",
  "MacBook",
  "Sony",
  "Samsung",
  "HydroFlask",
  "Yeti",
  "Nike",
  "Dell",
  "Lenovo",
  "Bose",
  "JBL",
  "BIU",
  "Anker",
  "Logitech",
];

function buildFallbackIntake(input: IntakeInput): IntakeExtraction {
  const combined = `${input.title} ${input.description} ${input.finderPrivateNotes ?? ""}`.toLowerCase();

  let category = "Personal Item";
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      category = rule.category;
      break;
    }
  }

  const foundBrand =
    BRAND_LIST.find((b) => combined.includes(b.toLowerCase())) ?? "Unbranded / Unknown";

  const colors = KNOWN_COLORS.filter((c) => combined.includes(c));
  if (colors.length === 0) colors.push("unspecified");

  const hasSensitive = SENSITIVE_KEYWORDS.some((kw) => combined.includes(kw));

  const features: string[] = [];
  if (combined.includes("sticker")) features.push("custom stickers");
  if (combined.includes("dent")) features.push("visible dent");
  if (combined.includes("scratch")) features.push("surface scratch");
  if (combined.includes("lanyard")) features.push("attached lanyard");
  if (combined.includes("case")) features.push("protective case");
  if (combined.includes("engraving") || combined.includes("initials")) {
    features.push("custom initials/engraving");
  }
  if (combined.includes("zipper")) features.push("distinctive zipper pull");
  if (features.length === 0) {
    features.push(`${input.zone} sighting`, `${category.toLowerCase()} profile`);
  }

  const privateDetails =
    input.finderPrivateNotes?.trim() ||
    (input.type === "FOUND"
      ? `Finder report note for ${input.title}: verify specific marks/contents mentioned in intake (${input.description.slice(0, 120)}).`
      : `Owner claim detail: ${input.description.slice(0, 120)}`);

  const publicSummary = hasSensitive
    ? `${category} reported ${input.type.toLowerCase()} near ${input.zone}. Sensitive details masked pending ownership verification.`
    : `${colors[0] !== "unspecified" ? colors[0] + " " : ""}${foundBrand !== "Unbranded / Unknown" ? foundBrand + " " : ""}${category.toLowerCase()} reported ${input.type.toLowerCase()} at ${input.zone}.`;

  return {
    category,
    brand: foundBrand,
    colors: colors.slice(0, 4),
    distinguishing_features: features.slice(0, 5),
    private_verification_details: privateDetails,
    has_sensitive_info: hasSensitive,
    public_summary: publicSummary,
    aiSource: "fallback",
  };
}

/**
 * Runs the Multimodal Intake & Privacy Redaction Agent.
 * Uses `@google/genai` Structured Outputs (and image `inlineData` when available)
 * with a bounded content-hash cache and deterministic offline fallback.
 */
export async function runIntakeAgent(
  input: IntakeInput,
  reportId?: string
): Promise<IntakeExtraction> {
  const cacheKey = TtlCache.hashParts(
    input.type,
    input.title,
    input.description,
    input.zone,
    input.finderPrivateNotes,
    input.imageData ? input.imageData.slice(0, 256) : ""
  );
  const cached = intakeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const ai = getGenAIClient();
  if (!ai) {
    const fallback = buildFallbackIntake(input);
    intakeCache.set(cacheKey, fallback);
    await logAgentEvent({
      agentName: "IntakeAgent",
      action: `EXTRACT_${input.type}`,
      status: "FALLBACK",
      summary: `Structured intake extraction (fallback mode) for "${input.title}" — sensitive=${fallback.has_sensitive_info}.`,
      metadata: { category: fallback.category, hasSensitiveInfo: fallback.has_sensitive_info },
      relatedReportId: reportId,
    });
    return fallback;
  }

  try {
    const promptText = `You are the Intake & Privacy Redaction Agent for a campus AI Lost & Found system.
Analyze the submitted ${input.type} item report and extract structured attributes.

Report Details:
- Type: ${input.type}
- Title: ${input.title}
- Description: ${input.description}
- Campus Zone: ${input.zone}
- Timestamp: ${input.occurredAt}
${input.finderPrivateNotes ? `- Finder Private Notes: ${input.finderPrivateNotes}` : ""}

Rules:
1. Extract category, brand (or "Unbranded / Unknown"), colors array, and distinguishing_features array.
2. Put specific secrets, serial/ID numbers, card numbers, exact sticker names, hidden dents, initials, or inner wallet/case contents into private_verification_details so an imposter cannot see them publicly.
3. Set has_sensitive_info to true if the item or image likely displays personal IDs, student cards, bank/credit cards, passports, room keys, or unlocked phone screens.
4. Write a concise public_summary that describes the item generally WITHOUT leaking private_verification_details or sensitive IDs.`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: promptText },
    ];
    const imagePart = parseRasterImageDataUrl(input.imageData);
    if (imagePart) {
      parts.push(imagePart);
    }

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING },
            brand: { type: Type.STRING },
            colors: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            distinguishing_features: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            private_verification_details: { type: Type.STRING },
            has_sensitive_info: { type: Type.BOOLEAN },
            public_summary: { type: Type.STRING },
          },
          required: [
            "category",
            "brand",
            "colors",
            "distinguishing_features",
            "private_verification_details",
            "has_sensitive_info",
            "public_summary",
          ],
        },
      },
    });

    if (!response.text) {
      throw new Error("Empty Gemini response");
    }

    const parsed = JSON.parse(response.text) as Omit<IntakeExtraction, "aiSource">;
    const result: IntakeExtraction = {
      ...parsed,
      colors: parsed.colors?.length ? parsed.colors : ["unspecified"],
      distinguishing_features: parsed.distinguishing_features?.length
        ? parsed.distinguishing_features
        : ["standard condition"],
      aiSource: "gemini",
    };

    intakeCache.set(cacheKey, result);

    await logAgentEvent({
      agentName: "IntakeAgent",
      action: `EXTRACT_${input.type}`,
      status: "SUCCESS",
      summary: `Gemini extracted ${result.category} (${result.brand}) for "${input.title}"; sensitive=${result.has_sensitive_info}.`,
      metadata: {
        category: result.category,
        brand: result.brand,
        hasSensitiveInfo: result.has_sensitive_info,
        multimodalImageUsed: Boolean(imagePart),
      },
      relatedReportId: reportId,
    });

    return result;
  } catch (error) {
    console.error("IntakeAgent Gemini error, using fallback:", error);
    const fallback = buildFallbackIntake(input);
    await logAgentEvent({
      agentName: "IntakeAgent",
      action: `EXTRACT_${input.type}`,
      status: "FALLBACK",
      summary: `Gemini error fell back to deterministic intake for "${input.title}".`,
      metadata: { error: error instanceof Error ? error.message : String(error) },
      relatedReportId: reportId,
    });
    return fallback;
  }
}
