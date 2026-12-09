import { z } from "zod";
import { CAMPUS_ZONES } from "./types";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/;
const ALLOWED_DEMO_PATH_REGEX = /^\/demo\/[a-z0-9-]+\.svg$/;

/**
 * Validates that an uploaded image is either a permitted raster data URL
 * (PNG, JPEG, WebP under 4 MB decoded) or an internal demo SVG path.
 */
export function isValidImageInput(value: string): boolean {
  if (ALLOWED_DEMO_PATH_REGEX.test(value)) {
    return true;
  }
  const match = value.match(ALLOWED_DATA_URL_REGEX);
  if (!match) {
    return false;
  }
  const base64Body = match[2];
  const estimatedBytes = Math.floor((base64Body.length * 3) / 4);
  return estimatedBytes > 0 && estimatedBytes <= MAX_IMAGE_BYTES;
}

/** Strips ASCII control characters while preserving normal newlines and tabs. */
export function sanitizeText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

export const createReportSchema = z.object({
  type: z.enum(["LOST", "FOUND"]),
  title: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(3, "Title must be at least 3 characters").max(140)),
  description: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z.string().min(5, "Description must be at least 5 characters").max(2000)
    ),
  zone: z.enum(CAMPUS_ZONES),
  occurredAt: z
    .string()
    .datetime({ offset: true })
    .or(z.string().refine((s) => !Number.isNaN(Date.parse(s)), "Invalid timestamp"))
    .optional(),
  reporterName: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(80))
    .optional(),
  reporterContact: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(120))
    .optional(),
  finderPrivateNotes: z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().max(600))
    .optional(),
  imageData: z
    .string()
    .refine(
      isValidImageInput,
      "Image must be a PNG, JPEG, or WebP data URL under 4 MB"
    )
    .nullable()
    .optional(),
});

export const reportsQuerySchema = z.object({
  type: z.enum(["LOST", "FOUND"]).optional(),
  zone: z.enum(CAMPUS_ZONES).optional(),
  q: z.string().transform(sanitizeText).pipe(z.string().max(100)).optional(),
});

export const verifyStartSchema = z.object({
  matchId: z
    .string()
    .trim()
    .min(5, "Invalid matchId")
    .max(64, "Invalid matchId"),
});

export const verifyMessageSchema = z.object({
  matchId: z
    .string()
    .trim()
    .min(5, "Invalid matchId")
    .max(64, "Invalid matchId"),
  message: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(2, "Verification reply must be at least 2 characters")
        .max(1000)
    ),
});

export const claimActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("MARK_RETURNED"),
  }),
  z.object({
    action: z.literal("RESOLVE_ESCALATION"),
    resolution: z.enum(["APPROVE", "REJECT"]),
    staffNote: z
      .string()
      .transform(sanitizeText)
      .pipe(z.string().max(500))
      .optional(),
  }),
]);

/** Formats Zod validation errors into a concise human-readable string. */
export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join("; ");
}
