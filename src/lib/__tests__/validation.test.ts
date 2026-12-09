import { describe, expect, it } from "vitest";
import {
  claimActionSchema,
  createReportSchema,
  isValidImageInput,
  reportsQuerySchema,
  verifyMessageSchema,
  verifyStartSchema,
} from "../validation";

describe("API Zod validation & image security", () => {
  it("accepts valid report payloads with allowed raster data URLs or demo SVGs", () => {
    const validPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const parsed = createReportSchema.safeParse({
      type: "FOUND",
      title: "Navy HydroFlask 32oz bottle",
      description: "Found near the Sports Complex locker hallway",
      zone: "Sports Complex",
      imageData: validPng,
      finderPrivateNotes: "Initials A.K. on base",
    });

    expect(parsed.success).toBe(true);
    expect(isValidImageInput("/demo/bottle.svg")).toBe(true);
  });

  it("rejects disallowed image MIME types and oversized payloads", () => {
    expect(isValidImageInput("data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==")).toBe(
      false
    );
    expect(isValidImageInput("https://evil.example.com/tracker.png")).toBe(false);

    const hugeBase64 = `data:image/png;base64,${"A".repeat(6_000_000)}`;
    expect(isValidImageInput(hugeBase64)).toBe(false);
  });

  it("rejects malformed report inputs (invalid zone, short title)", () => {
    const badZone = createReportSchema.safeParse({
      type: "LOST",
      title: "Wallet",
      description: "Lost leather wallet",
      zone: "Unknown Building",
    });
    expect(badZone.success).toBe(false);

    const shortTitle = createReportSchema.safeParse({
      type: "LOST",
      title: "ID",
      description: "Lost student ID",
      zone: "Library",
    });
    expect(shortTitle.success).toBe(false);
  });

  it("validates query params, verification messages, and claim actions", () => {
    expect(
      reportsQuerySchema.safeParse({ type: "FOUND", zone: "Library", q: "bottle" })
        .success
    ).toBe(true);
    expect(reportsQuerySchema.safeParse({ zone: "Mars" }).success).toBe(false);

    expect(verifyStartSchema.safeParse({ matchId: "cm123456" }).success).toBe(true);
    expect(verifyStartSchema.safeParse({ matchId: "" }).success).toBe(false);

    expect(
      verifyMessageSchema.safeParse({ matchId: "cm123456", message: "a" }).success
    ).toBe(false);

    expect(
      claimActionSchema.safeParse({
        action: "RESOLVE_ESCALATION",
        resolution: "APPROVE",
      }).success
    ).toBe(true);
    expect(
      claimActionSchema.safeParse({ action: "DELETE_EVERYTHING" }).success
    ).toBe(false);
  });
});
