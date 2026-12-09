import { CAMPUS_ZONES } from "./types";

const ZONE_PROXIMITY: Record<string, Record<string, number>> = {
  Library: {
    Library: 100,
    "Student Center": 82,
    "Main Auditorium": 74,
    Cafeteria: 65,
    "Sports Complex": 42,
  },
  "Student Center": {
    Library: 82,
    "Student Center": 100,
    "Main Auditorium": 80,
    Cafeteria: 88,
    "Sports Complex": 55,
  },
  "Main Auditorium": {
    Library: 74,
    "Student Center": 80,
    "Main Auditorium": 100,
    Cafeteria: 68,
    "Sports Complex": 50,
  },
  Cafeteria: {
    Library: 65,
    "Student Center": 88,
    "Main Auditorium": 68,
    Cafeteria: 100,
    "Sports Complex": 60,
  },
  "Sports Complex": {
    Library: 42,
    "Student Center": 55,
    "Main Auditorium": 50,
    Cafeteria: 60,
    "Sports Complex": 100,
  },
};

export interface SpatioTemporalResult {
  score: number;
  zoneScore: number;
  timeScore: number;
  hoursApart: number;
  explanation: string;
}

export function computeZoneProximity(zoneA: string, zoneB: string): number {
  if (zoneA === zoneB) return 100;
  const row = ZONE_PROXIMITY[zoneA];
  if (row && typeof row[zoneB] === "number") {
    return row[zoneB];
  }
  const knownA = CAMPUS_ZONES.includes(zoneA as (typeof CAMPUS_ZONES)[number]);
  const knownB = CAMPUS_ZONES.includes(zoneB as (typeof CAMPUS_ZONES)[number]);
  return knownA && knownB ? 50 : 60;
}

/**
 * Computes spatio-temporal alignment (0-100) between a Lost report and Found report.
 * Rewards same/adjacent campus zones and found timestamps occurring shortly after lost timestamps.
 */
export function computeSpatioTemporalScore(
  lostZone: string,
  foundZone: string,
  lostAt: Date,
  foundAt: Date
): SpatioTemporalResult {
  const zoneScore = computeZoneProximity(lostZone, foundZone);

  const diffHoursSigned =
    (foundAt.getTime() - lostAt.getTime()) / (1000 * 60 * 60);
  const absHours = Math.abs(diffHoursSigned);

  let timeScore: number;
  if (diffHoursSigned >= -1 && diffHoursSigned <= 4) {
    timeScore = 100;
  } else if (diffHoursSigned > 4 && diffHoursSigned <= 24) {
    timeScore = Math.round(95 - ((diffHoursSigned - 4) / 20) * 20);
  } else if (diffHoursSigned > 24 && diffHoursSigned <= 96) {
    timeScore = Math.round(75 - ((diffHoursSigned - 24) / 72) * 35);
  } else if (diffHoursSigned < -1 && diffHoursSigned >= -12) {
    // Slightly unusual if reported found before lost (clock/estimate drift)
    timeScore = Math.round(72 - Math.abs(diffHoursSigned) * 3);
  } else if (absHours <= 168) {
    timeScore = 35;
  } else {
    timeScore = 18;
  }

  const score = Math.max(
    0,
    Math.min(100, Math.round(zoneScore * 0.55 + timeScore * 0.45))
  );

  const sameZone = lostZone === foundZone;
  const timingPhrase =
    diffHoursSigned >= 0
      ? `${absHours.toFixed(1)}h after lost timestamp`
      : `${absHours.toFixed(1)}h timestamp offset`;

  const explanation = sameZone
    ? `Same campus zone (${lostZone}) and ${timingPhrase}.`
    : `Adjacent/nearby zones (${lostZone} ↔ ${foundZone}, proximity ${zoneScore}/100) with ${timingPhrase}.`;

  return {
    score,
    zoneScore,
    timeScore,
    hoursApart: Number(absHours.toFixed(1)),
    explanation,
  };
}
