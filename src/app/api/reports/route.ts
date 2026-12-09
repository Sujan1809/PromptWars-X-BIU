import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toMatchCandidateDTO, toPublicItemReport } from "@/lib/redaction";
import { runIntakeAgent } from "@/lib/agents/intakeAgent";
import { runMatcherAgentForReport } from "@/lib/agents/matcherAgent";
import {
  createReportSchema,
  formatZodError,
  reportsQuerySchema,
} from "@/lib/validation";

/**
 * `GET /api/reports`
 * Returns public-safe Lost & Found item reports with optional `type`, `zone`, and `q` query filters.
 * Sensitive `privateVerificationDetails` are stripped and unverified found ID/card previews remain masked.
 */
export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const parsedQuery = reportsQuerySchema.safeParse({
      type: searchParams.get("type") ?? undefined,
      zone: searchParams.get("zone") ?? undefined,
      q: searchParams.get("q") ?? undefined,
    });

    if (!parsedQuery.success) {
      return NextResponse.json(
        { error: formatZodError(parsedQuery.error) },
        { status: 400 }
      );
    }

    const { type, zone, q } = parsedQuery.data;

    const reports = await prisma.itemReport.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(zone ? { zone } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        foundMatches: {
          select: { status: true },
        },
      },
    });

    const filtered = q
      ? reports.filter((r) => {
          const hay =
            `${r.title} ${r.description} ${r.category} ${r.brand} ${r.colorsJson} ${r.zone}`.toLowerCase();
          return hay.includes(q.toLowerCase());
        })
      : reports;

    const publicReports = filtered.map((r) => {
      const hasVerifiedMatch = r.foundMatches.some((m) => m.status === "VERIFIED");
      return toPublicItemReport(r, {
        revealSensitive:
          hasVerifiedMatch ||
          r.status === "READY_FOR_PICKUP" ||
          r.status === "RETURNED",
      });
    });

    return NextResponse.json({ reports: publicReports });
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json(
      { error: "Failed to load item reports" },
      { status: 500 }
    );
  }
}

/**
 * `POST /api/reports`
 * Validates report payload via Zod, executes `runIntakeAgent` for multimodal attribute extraction
 * and privacy redaction, persists the report, and triggers `runMatcherAgentForReport`.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody: unknown = await req.json();
    const parsed = createReportSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const occurredDate = body.occurredAt ? new Date(body.occurredAt) : new Date();
    const safeOccurredAt = Number.isNaN(occurredDate.getTime())
      ? new Date()
      : occurredDate;

    const extraction = await runIntakeAgent({
      type: body.type,
      title: body.title,
      description: body.description,
      zone: body.zone,
      occurredAt: safeOccurredAt.toISOString(),
      imageData: body.imageData ?? null,
      finderPrivateNotes: body.finderPrivateNotes,
    });

    const created = await prisma.itemReport.create({
      data: {
        type: body.type,
        status: "OPEN",
        title: body.title,
        description: body.description,
        zone: body.zone,
        occurredAt: safeOccurredAt,
        reporterName: body.reporterName || "Campus Member",
        reporterContact: body.reporterContact || "campus-user@biu.edu",
        imageData: body.imageData ?? null,
        category: extraction.category,
        brand: extraction.brand,
        colorsJson: JSON.stringify(extraction.colors),
        distinguishingFeaturesJson: JSON.stringify(
          extraction.distinguishing_features
        ),
        privateVerificationDetails: extraction.private_verification_details,
        hasSensitiveInfo: extraction.has_sensitive_info,
        aiSummary: extraction.public_summary,
        aiSource: extraction.aiSource,
      },
    });

    await runMatcherAgentForReport(created);

    const refreshed = await prisma.itemReport.findUniqueOrThrow({
      where: { id: created.id },
    });

    const rawMatches = await prisma.matchCandidate.findMany({
      where:
        created.type === "LOST"
          ? { lostItemId: created.id }
          : { foundItemId: created.id },
      orderBy: { matchScore: "desc" },
      include: {
        lostItem: true,
        foundItem: true,
        verificationSession: true,
        claimPass: true,
      },
    });

    return NextResponse.json({
      report: toPublicItemReport(refreshed),
      extraction: {
        category: extraction.category,
        brand: extraction.brand,
        colors: extraction.colors,
        distinguishingFeatures: extraction.distinguishing_features,
        hasSensitiveInfo: extraction.has_sensitive_info,
        publicSummary: extraction.public_summary,
        aiSource: extraction.aiSource,
      },
      matches: rawMatches.map(toMatchCandidateDTO),
    });
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json(
      { error: "Failed to submit report" },
      { status: 500 }
    );
  }
}
