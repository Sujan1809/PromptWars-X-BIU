import { describe, expect, it } from "vitest";
import {
  computeSpatioTemporalScore,
  computeZoneProximity,
} from "../spatialTemporal";

describe("spatialTemporal scoring", () => {
  it("gives 100 proximity for identical campus zones", () => {
    expect(computeZoneProximity("Library", "Library")).toBe(100);
    expect(computeZoneProximity("Cafeteria", "Cafeteria")).toBe(100);
  });

  it("scores adjacent zones higher than distant zones", () => {
    const adjacent = computeZoneProximity("Student Center", "Cafeteria");
    const distant = computeZoneProximity("Library", "Sports Complex");
    expect(adjacent).toBeGreaterThan(distant);
    expect(adjacent).toBe(88);
    expect(distant).toBe(42);
  });

  it("scores same-zone found shortly after lost at 100", () => {
    const lostAt = new Date("2026-12-09T10:00:00Z");
    const foundAt = new Date("2026-12-09T12:00:00Z");
    const result = computeSpatioTemporalScore(
      "Library",
      "Library",
      lostAt,
      foundAt
    );

    expect(result.score).toBe(100);
    expect(result.zoneScore).toBe(100);
    expect(result.timeScore).toBe(100);
    expect(result.hoursApart).toBe(2);
  });

  it("decays score for distant zones and multi-day time gaps", () => {
    const lostAt = new Date("2026-12-01T10:00:00Z");
    const foundAt = new Date("2026-12-05T10:00:00Z");
    const result = computeSpatioTemporalScore(
      "Library",
      "Sports Complex",
      lostAt,
      foundAt
    );

    expect(result.score).toBeLessThan(50);
    expect(result.hoursApart).toBe(96);
  });
});
