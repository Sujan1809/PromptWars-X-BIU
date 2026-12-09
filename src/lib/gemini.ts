import { GoogleGenAI } from "@google/genai";
import { TtlCache } from "./cache";

export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_EMBEDDING_MODEL = "text-embedding-004";

const embeddingCache = new TtlCache<number[]>(250, 30 * 60 * 1000);

/**
 * Checks whether a real `GEMINI_API_KEY` is configured on the server.
 * Never exposed to client bundles.
 */
export function hasGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && !key.includes("your-key"));
}

/**
 * Returns a configured `@google/genai` client instance, or `null` if no API key is set.
 */
export function getGenAIClient(): GoogleGenAI | null {
  if (!hasGeminiKey()) {
    return null;
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
}

export interface InlineImagePart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

/**
 * Extracts a Gemini-compatible raster `inlineData` part from a base64 data URL.
 * Non-raster images (such as SVG demo assets) return `null` and are represented via text context.
 */
export function parseRasterImageDataUrl(
  imageData?: string | null
): InlineImagePart | null {
  if (!imageData) return null;
  const match = imageData.match(
    /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/
  );
  if (!match) return null;
  const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  return {
    inlineData: {
      mimeType,
      data: match[2],
    },
  };
}

/**
 * Generates and caches a Gemini text embedding vector for semantic item matching.
 * Returns `null` when running in offline/fallback mode or if the API call fails.
 */
export async function getCachedTextEmbedding(
  text: string
): Promise<number[] | null> {
  const normalized = text.trim();
  if (!normalized) return null;

  const cacheKey = TtlCache.hashParts(GEMINI_EMBEDDING_MODEL, normalized);
  const cached = embeddingCache.get(cacheKey);
  if (cached) return cached;

  const ai = getGenAIClient();
  if (!ai) return null;

  try {
    const response = await ai.models.embedContent({
      model: GEMINI_EMBEDDING_MODEL,
      contents: normalized,
    });
    const values = response.embeddings?.[0]?.values;
    if (!values || values.length === 0) return null;
    embeddingCache.set(cacheKey, values);
    return values;
  } catch (error) {
    console.error("Gemini embedContent error:", error);
    return null;
  }
}

/** Computes cosine similarity in [0, 1] between two equal-length embedding vectors. */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, dot / denom));
}
