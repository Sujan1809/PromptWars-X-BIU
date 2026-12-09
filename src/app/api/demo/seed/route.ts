import { NextResponse } from "next/server";
import { seedHackathonDemoData } from "@/lib/demoData";

/**
 * `POST /api/demo/seed`
 * Resets and seeds 5 realistic Lost & Found demo pairs, candidate matches,
 * an escalated dispute, a pre-issued Claim Pass QR, and Agent Activity Logs.
 */
export async function POST() {
  try {
    const result = await seedHackathonDemoData();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("POST /api/demo/seed error:", error);
    return NextResponse.json(
      { error: "Failed to seed hackathon demo data" },
      { status: 500 }
    );
  }
}
