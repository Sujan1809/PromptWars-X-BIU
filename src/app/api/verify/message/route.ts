import { NextRequest, NextResponse } from "next/server";
import { evaluateVerificationTurn } from "@/lib/agents/verifierAgent";
import { toClaimPassDTO, toVerificationSessionDTO } from "@/lib/redaction";
import { formatZodError, verifyMessageSchema } from "@/lib/validation";

/**
 * `POST /api/verify/message`
 * Evaluates a claimant's ownership verification answer and triggers `issueClaimPass`
 * when confidence crosses the `VERIFIED` threshold.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody: unknown = await req.json();
    const parsed = verifyMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { session, claimPass } = await evaluateVerificationTurn(
      parsed.data.matchId,
      parsed.data.message
    );

    return NextResponse.json({
      session: toVerificationSessionDTO(session),
      claimPass: toClaimPassDTO(claimPass),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to evaluate verification response";
    if (message.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    console.error("POST /api/verify/message error:", error);
    return NextResponse.json(
      { error: "Failed to evaluate verification response" },
      { status: 500 }
    );
  }
}
