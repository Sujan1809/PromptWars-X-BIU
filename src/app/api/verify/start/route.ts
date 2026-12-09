import { NextRequest, NextResponse } from "next/server";
import { startVerificationSession } from "@/lib/agents/verifierAgent";
import { toVerificationSessionDTO } from "@/lib/redaction";
import { formatZodError, verifyStartSchema } from "@/lib/validation";

/**
 * `POST /api/verify/start`
 * Initializes (or resumes) an ownership verification session for a candidate match.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody: unknown = await req.json();
    const parsed = verifyStartSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const session = await startVerificationSession(parsed.data.matchId);
    return NextResponse.json({ session: toVerificationSessionDTO(session) });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to start verification session";
    if (message.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    console.error("POST /api/verify/start error:", error);
    return NextResponse.json(
      { error: "Failed to start verification session" },
      { status: 500 }
    );
  }
}
