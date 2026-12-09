import { NextRequest, NextResponse } from "next/server";
import {
  markClaimReturned,
  resolveEscalatedMatch,
} from "@/lib/agents/coordinatorAgent";
import { toClaimPassDTO } from "@/lib/redaction";
import { claimActionSchema, formatZodError } from "@/lib/validation";

/**
 * `POST /api/claims/[id]`
 * Handles Claim Pass return completion (`MARK_RETURNED`) and Staff Dashboard
 * escalation overrides (`RESOLVE_ESCALATION`).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length < 5) {
      return NextResponse.json({ error: "Invalid resource ID" }, { status: 400 });
    }

    const rawBody: unknown = await req.json();
    const parsed = claimActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    if (parsed.data.action === "MARK_RETURNED") {
      const updated = await markClaimReturned(id.trim());
      return NextResponse.json({ claimPass: toClaimPassDTO(updated) });
    }

    const result = await resolveEscalatedMatch(
      id.trim(),
      parsed.data.resolution,
      parsed.data.staffNote
    );
    return NextResponse.json({
      status: result.status,
      claimPass: toClaimPassDTO(result.claimPass),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update claim or escalation";
    if (message.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    console.error("POST /api/claims/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update claim or escalation" },
      { status: 500 }
    );
  }
}
