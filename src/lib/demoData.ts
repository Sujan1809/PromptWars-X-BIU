import { prisma } from "./prisma";
import { computeSpatioTemporalScore } from "./spatialTemporal";
import { hasGeminiKey } from "./gemini";
import type { ChatMessage, ClaimTimelineEvent } from "./types";

export async function seedHackathonDemoData() {
  // Clean existing demo/test state for a repeatable 60-second live demo
  await prisma.agentLog.deleteMany();
  await prisma.claimPass.deleteMany();
  await prisma.verificationSession.deleteMany();
  await prisma.matchCandidate.deleteMany();
  await prisma.itemReport.deleteMany();

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);
  const aiSource = hasGeminiKey() ? "gemini" : "fallback";

  // 1. Student ID Card (Sensitive Info -> Blurred, Candidate Match 92%)
  const idLost = await prisma.itemReport.create({
    data: {
      type: "LOST",
      status: "MATCHED",
      title: "Blue lanyard with BIU Student ID card",
      description:
        "Dropped my BIU campus ID card on a royal blue lanyard while printing near the 2nd floor study desks.",
      zone: "Library",
      occurredAt: hoursAgo(5),
      reporterName: "Maya Lin",
      reporterContact: "maya.lin@biu.edu",
      imageData: "/demo/id-card.svg",
      category: "ID & Cards",
      brand: "BIU",
      colorsJson: JSON.stringify(["blue", "white", "teal"]),
      distinguishingFeaturesJson: JSON.stringify([
        "royal blue lanyard",
        "clear plastic sleeve",
        "star corner punch",
      ]),
      privateVerificationDetails:
        "Name: Maya Lin, Student ID ends in 4829, teal MetroCard tucked behind ID, gold star punch on corner",
      hasSensitiveInfo: true,
      aiSummary:
        "BIU campus ID card on a blue lanyard reported lost in Library.",
      aiSource,
    },
  });

  const idFound = await prisma.itemReport.create({
    data: {
      type: "FOUND",
      status: "MATCHED",
      title: "Student ID card & transit pass in clear sleeve",
      description:
        "Found a university student ID card attached to a blue lanyard by the Library entrance kiosk. Keeping personal info hidden.",
      zone: "Library",
      occurredAt: hoursAgo(3.5),
      reporterName: "Campus Library Desk",
      reporterContact: "library-desk@biu.edu",
      imageData: "/demo/id-card.svg",
      category: "ID & Cards",
      brand: "BIU",
      colorsJson: JSON.stringify(["blue", "white", "teal"]),
      distinguishingFeaturesJson: JSON.stringify([
        "blue lanyard",
        "secondary transit card",
        "star corner punch",
      ]),
      privateVerificationDetails:
        "Name: Maya Lin, Student ID ends in 4829, teal MetroCard tucked behind ID, gold star punch on corner",
      hasSensitiveInfo: true,
      aiSummary:
        "ID & Cards item found in Library. Sensitive photo and details masked pending ownership verification.",
      aiSource,
    },
  });

  // 2. Silver MacBook Pro with Stickers (Escalated Dispute for Staff Dashboard)
  const laptopLost = await prisma.itemReport.create({
    data: {
      type: "LOST",
      status: "MATCHED",
      title: "14-inch silver MacBook Pro with tech stickers",
      description:
        "Left my silver MacBook Pro on a charging booth table after the AI club meeting.",
      zone: "Student Center",
      occurredAt: hoursAgo(12),
      reporterName: "Alex Rivera",
      reporterContact: "a.rivera@biu.edu",
      imageData: "/demo/laptop.svg",
      category: "Electronics",
      brand: "Apple",
      colorsJson: JSON.stringify(["silver", "purple", "blue"]),
      distinguishingFeaturesJson: JSON.stringify([
        "hexagonal hackathon sticker",
        "AI lab sticker",
        "faint scratch near charging port",
      ]),
      privateVerificationDetails:
        "Purple Hackathon 2026 hexagonal sticker on bottom-left, BIU AI Lab blue sticker on bottom-right, faint scratch near MagSafe port",
      hasSensitiveInfo: false,
      aiSummary:
        "Silver Apple MacBook Pro with two tech stickers reported lost at Student Center.",
      aiSource,
    },
  });

  const laptopFound = await prisma.itemReport.create({
    data: {
      type: "FOUND",
      status: "MATCHED",
      title: "Silver Apple laptop left on charging booth table",
      description:
        "Turned in an unattended silver laptop with two stickers on the lid from the Student Center cafe area.",
      zone: "Student Center",
      occurredAt: hoursAgo(10),
      reporterName: "Student Center Staff",
      reporterContact: "safety-sc@biu.edu",
      imageData: "/demo/laptop.svg",
      category: "Electronics",
      brand: "Apple",
      colorsJson: JSON.stringify(["silver", "purple", "blue"]),
      distinguishingFeaturesJson: JSON.stringify([
        "two lid stickers",
        "minor port scratch",
        "14-inch chassis",
      ]),
      privateVerificationDetails:
        "Purple Hackathon 2026 hexagonal sticker on bottom-left, BIU AI Lab blue sticker on bottom-right, faint scratch near MagSafe port",
      hasSensitiveInfo: false,
      aiSummary:
        "Silver Apple laptop with distinctive lid stickers found at Student Center.",
      aiSource,
    },
  });

  // 3. Insulated Water Bottle with Dent (Candidate Match 88%)
  const bottleLost = await prisma.itemReport.create({
    data: {
      type: "LOST",
      status: "MATCHED",
      title: "Matte navy HydroFlask 32oz water bottle",
      description:
        "Forgot my dark blue HydroFlask near the indoor court bleachers after intramural practice.",
      zone: "Sports Complex",
      occurredAt: hoursAgo(8),
      reporterName: "Arjun Kapoor",
      reporterContact: "arjun.k@biu.edu",
      imageData: "/demo/bottle.svg",
      category: "Drinkware",
      brand: "HydroFlask",
      colorsJson: JSON.stringify(["navy", "blue", "yellow"]),
      distinguishingFeaturesJson: JSON.stringify([
        "32oz insulated body",
        "dent near base",
        "cap sticker",
      ]),
      privateVerificationDetails:
        "Golf-ball sized dent on lower right base, yellow mountain sticker on screw cap, initials A.K. written on bottom",
      hasSensitiveInfo: false,
      aiSummary:
        "Navy HydroFlask 32oz bottle with base dent reported lost at Sports Complex.",
      aiSource,
    },
  });

  const bottleFound = await prisma.itemReport.create({
    data: {
      type: "FOUND",
      status: "MATCHED",
      title: "Dark blue insulated 32oz steel bottle with dent",
      description:
        "Found a matte navy HydroFlask bottle outside the locker hallway with a small sticker on the cap and a noticeable dent.",
      zone: "Sports Complex",
      occurredAt: hoursAgo(6),
      reporterName: "Gym Attendant",
      reporterContact: "sports-desk@biu.edu",
      imageData: "/demo/bottle.svg",
      category: "Drinkware",
      brand: "HydroFlask",
      colorsJson: JSON.stringify(["navy", "blue", "yellow"]),
      distinguishingFeaturesJson: JSON.stringify([
        "lower right base dent",
        "yellow cap sticker",
        "initials on bottom",
      ]),
      privateVerificationDetails:
        "Golf-ball sized dent on lower right base, yellow mountain sticker on screw cap, initials A.K. written on bottom",
      hasSensitiveInfo: false,
      aiSummary:
        "Dark blue HydroFlask insulated bottle with dent found at Sports Complex.",
      aiSource,
    },
  });

  // 4. Wireless Headphones (Pre-verified with Claim Pass QR ready)
  const hpLost = await prisma.itemReport.create({
    data: {
      type: "LOST",
      status: "READY_FOR_PICKUP",
      title: "Black Sony WH-1000XM5 headphones in gray case",
      description:
        "Left my Sony headphones in Row G after the keynote talk.",
      zone: "Main Auditorium",
      occurredAt: hoursAgo(20),
      reporterName: "Priya Nair",
      reporterContact: "priya.n@biu.edu",
      imageData: "/demo/headphones.svg",
      category: "Electronics",
      brand: "Sony",
      colorsJson: JSON.stringify(["black", "gray", "red"]),
      distinguishingFeaturesJson: JSON.stringify([
        "gray fabric zippered case",
        "red zipper pull",
        "charging cable inside",
      ]),
      privateVerificationDetails:
        "Red paracord zipper pull tied onto case, USB-C cable with blue velcro strap inside pocket",
      hasSensitiveInfo: false,
      aiSummary:
        "Black Sony over-ear headphones in gray fabric case lost at Main Auditorium.",
      aiSource,
    },
  });

  const hpFound = await prisma.itemReport.create({
    data: {
      type: "FOUND",
      status: "READY_FOR_PICKUP",
      title: "Matte black over-ear Sony headphones in fabric case",
      description:
        "Usher picked up a gray zippered headphone case containing black Sony headphones near the backstage exit.",
      zone: "Main Auditorium",
      occurredAt: hoursAgo(18),
      reporterName: "Auditorium Usher",
      reporterContact: "auditorium@biu.edu",
      imageData: "/demo/headphones.svg",
      category: "Electronics",
      brand: "Sony",
      colorsJson: JSON.stringify(["black", "gray", "red"]),
      distinguishingFeaturesJson: JSON.stringify([
        "fabric zippered case",
        "custom zipper pull",
        "usb-c cable inside",
      ]),
      privateVerificationDetails:
        "Red paracord zipper pull tied onto case, USB-C cable with blue velcro strap inside pocket",
      hasSensitiveInfo: false,
      aiSummary:
        "Matte black Sony headphones in gray zippered case found at Main Auditorium.",
      aiSource,
    },
  });

  // 5. Leather Cardholder Wallet (Sensitive Info -> Blurred, Candidate Match 87%)
  const walletLost = await prisma.itemReport.create({
    data: {
      type: "LOST",
      status: "MATCHED",
      title: "Cognac brown slim leather cardholder wallet",
      description:
        "Slipped out of my jacket pocket near the salad bar at lunch.",
      zone: "Cafeteria",
      occurredAt: hoursAgo(4),
      reporterName: "Jordan Reid",
      reporterContact: "j.reid@biu.edu",
      imageData: "/demo/wallet.svg",
      category: "Wallet & Cash",
      brand: "Unbranded / Unknown",
      colorsJson: JSON.stringify(["brown", "cognac", "green"]),
      distinguishingFeaturesJson: JSON.stringify([
        "slim leather cardholder",
        "campus dining card",
        "embossed initials",
      ]),
      privateVerificationDetails:
        "Green campus dining card ending in 9104, folded coffee shop stamp card with 4 stamps, embossed initials J.R. inside fold",
      hasSensitiveInfo: true,
      aiSummary:
        "Cognac brown leather cardholder wallet reported lost in Cafeteria.",
      aiSource,
    },
  });

  const walletFound = await prisma.itemReport.create({
    data: {
      type: "FOUND",
      status: "MATCHED",
      title: "Tan leather cardholder containing campus dining card",
      description:
        "Found a slim tan/cognac leather cardholder by the Cafeteria tray return. Contains personal cards (masked for privacy).",
      zone: "Cafeteria",
      occurredAt: hoursAgo(2.5),
      reporterName: "Dining Supervisor",
      reporterContact: "dining-safety@biu.edu",
      imageData: "/demo/wallet.svg",
      category: "Wallet & Cash",
      brand: "Unbranded / Unknown",
      colorsJson: JSON.stringify(["tan", "brown", "green"]),
      distinguishingFeaturesJson: JSON.stringify([
        "leather cardholder",
        "dining card inside",
        "stamp card",
      ]),
      privateVerificationDetails:
        "Green campus dining card ending in 9104, folded coffee shop stamp card with 4 stamps, embossed initials J.R. inside fold",
      hasSensitiveInfo: true,
      aiSummary:
        "Wallet & Cash item found in Cafeteria. Sensitive cards and details masked pending ownership verification.",
      aiSource,
    },
  });

  // Create MatchCandidates using real spatio-temporal scoring
  const stId = computeSpatioTemporalScore(
    idLost.zone,
    idFound.zone,
    idLost.occurredAt,
    idFound.occurredAt
  );
  const idMatch = await prisma.matchCandidate.create({
    data: {
      lostItemId: idLost.id,
      foundItemId: idFound.id,
      semanticScore: 90,
      spatioTemporalScore: stId.score,
      matchScore: Math.round(90 * 0.7 + stId.score * 0.3),
      matchReason: `Both reports describe a BIU student ID card in a clear sleeve on a blue lanyard with matching star punch features. ${stId.explanation}`,
      status: "CANDIDATE",
    },
  });

  const stLaptop = computeSpatioTemporalScore(
    laptopLost.zone,
    laptopFound.zone,
    laptopLost.occurredAt,
    laptopFound.occurredAt
  );
  const laptopMatch = await prisma.matchCandidate.create({
    data: {
      lostItemId: laptopLost.id,
      foundItemId: laptopFound.id,
      semanticScore: 88,
      spatioTemporalScore: stLaptop.score,
      matchScore: Math.round(88 * 0.7 + stLaptop.score * 0.3),
      matchReason: `Silver 14-inch Apple laptop with two matching lid stickers and charging booth context align closely. ${stLaptop.explanation}`,
      status: "ESCALATED_TO_DESK",
    },
  });

  const laptopMessages: ChatMessage[] = [
    {
      role: "assistant",
      content:
        'Hi! Please verify ownership of "Silver Apple laptop left on charging booth table":\n\n1. Name the two specific stickers on the laptop lid and where they sit.\n2. Mention any small cosmetic mark near the ports.',
      timestamp: hoursAgo(9).toISOString(),
    },
    {
      role: "user",
      content:
        "It has a purple hackathon sticker and a blue AI club sticker on the lid.",
      timestamp: hoursAgo(8.8).toISOString(),
    },
    {
      role: "assistant",
      content:
        "Thanks — those partially align, though the port mark and exact sticker text were missing. Escalating to the Student Center Safety Hub for quick visual desk confirmation.",
      timestamp: hoursAgo(8.7).toISOString(),
    },
  ];

  await prisma.verificationSession.create({
    data: {
      matchId: laptopMatch.id,
      questionsJson: JSON.stringify([
        "Name the two specific stickers on the laptop lid and where they sit.",
        "Mention any small cosmetic mark near the ports.",
      ]),
      messagesJson: JSON.stringify(laptopMessages),
      verificationConfidence: 62,
      decision: "ESCALATED_TO_DESK",
      decisionReason:
        "Claimant identified sticker colors/themes accurately (62% confidence) but omitted exact scratch location; escalated for desk photo ID check.",
      turnCount: 2,
    },
  });

  const stBottle = computeSpatioTemporalScore(
    bottleLost.zone,
    bottleFound.zone,
    bottleLost.occurredAt,
    bottleFound.occurredAt
  );
  const bottleMatch = await prisma.matchCandidate.create({
    data: {
      lostItemId: bottleLost.id,
      foundItemId: bottleFound.id,
      semanticScore: 85,
      spatioTemporalScore: stBottle.score,
      matchScore: Math.round(85 * 0.7 + stBottle.score * 0.3),
      matchReason: `Matte navy 32oz HydroFlask with cap sticker and base dent matches both reports. ${stBottle.explanation}`,
      status: "CANDIDATE",
    },
  });

  const stHp = computeSpatioTemporalScore(
    hpLost.zone,
    hpFound.zone,
    hpLost.occurredAt,
    hpFound.occurredAt
  );
  const hpMatch = await prisma.matchCandidate.create({
    data: {
      lostItemId: hpLost.id,
      foundItemId: hpFound.id,
      semanticScore: 93,
      spatioTemporalScore: stHp.score,
      matchScore: Math.round(93 * 0.7 + stHp.score * 0.3),
      matchReason: `Black Sony WH-1000XM5 over-ear headphones in gray zippered fabric case align in both reports. ${stHp.explanation}`,
      status: "VERIFIED",
    },
  });

  const hpMessages: ChatMessage[] = [
    {
      role: "assistant",
      content:
        'Please verify ownership of "Matte black over-ear Sony headphones in fabric case":\n\n1. Describe any custom pull or tag attached to the case zipper.\n2. What cable or accessory is stored inside the pocket?',
      timestamp: hoursAgo(16).toISOString(),
    },
    {
      role: "user",
      content:
        "I tied a red paracord zipper pull on the case and keep a USB-C cable wrapped with a blue velcro strap inside.",
      timestamp: hoursAgo(15.8).toISOString(),
    },
    {
      role: "assistant",
      content:
        "Ownership verified! Your details match the red paracord pull and blue velcro USB-C cable inside the case. Claim Pass FP-849-X2K is ready.",
      timestamp: hoursAgo(15.7).toISOString(),
    },
  ];

  await prisma.verificationSession.create({
    data: {
      matchId: hpMatch.id,
      questionsJson: JSON.stringify([
        "Describe any custom pull or tag attached to the case zipper.",
        "What cable or accessory is stored inside the pocket?",
      ]),
      messagesJson: JSON.stringify(hpMessages),
      verificationConfidence: 94,
      decision: "VERIFIED",
      decisionReason:
        "Exact match on red paracord zipper pull and blue velcro USB-C cable.",
      turnCount: 1,
    },
  });

  const hpTimeline: ClaimTimelineEvent[] = [
    {
      stage: "Reported",
      timestamp: hoursAgo(18).toISOString(),
      note: "Found report logged in Main Auditorium.",
    },
    {
      stage: "Matched",
      timestamp: hoursAgo(17.5).toISOString(),
      note: "Autonomous Matcher linked lost & found items (95% score).",
    },
    {
      stage: "Verified",
      timestamp: hoursAgo(15.7).toISOString(),
      note: "Ownership Verifier Agent confirmed claimant ownership (94%).",
    },
    {
      stage: "Ready for Pickup",
      timestamp: hoursAgo(15.6).toISOString(),
      note: "Claim Pass FP-849-X2K issued for Main Auditorium — Box Office & Campus Patrol Booth.",
    },
  ];

  await prisma.claimPass.create({
    data: {
      matchId: hpMatch.id,
      claimToken: "FP-849-X2K",
      qrPayload: JSON.stringify({
        token: "FP-849-X2K",
        matchId: hpMatch.id,
        item: hpFound.title,
        desk: "Main Auditorium — Box Office & Campus Patrol Booth",
      }),
      pickupDesk: "Main Auditorium — Box Office & Campus Patrol Booth",
      deskHours: "Daily 09:00 AM – 09:00 PM",
      handoffInstructions:
        "Meet the event duty officer at the Main Auditorium west foyer desk with your Claim Token.",
      currentStage: "Ready for Pickup",
      timelineJson: JSON.stringify(hpTimeline),
    },
  });

  const stWallet = computeSpatioTemporalScore(
    walletLost.zone,
    walletFound.zone,
    walletLost.occurredAt,
    walletFound.occurredAt
  );
  const walletMatch = await prisma.matchCandidate.create({
    data: {
      lostItemId: walletLost.id,
      foundItemId: walletFound.id,
      semanticScore: 84,
      spatioTemporalScore: stWallet.score,
      matchScore: Math.round(84 * 0.7 + stWallet.score * 0.3),
      matchReason: `Cognac/tan slim leather cardholder wallet reported in the same Cafeteria dining zone. ${stWallet.explanation}`,
      status: "CANDIDATE",
    },
  });

  // Seed realistic Agent Activity Logs so the Staff Dashboard tells the full autonomous story
  await prisma.agentLog.createMany({
    data: [
      {
        agentName: "IntakeAgent",
        action: "EXTRACT_FOUND",
        status: "SUCCESS",
        summary:
          'Flagged sensitive info on "Student ID card & transit pass in clear sleeve" (Library) and masked preview publicly.',
        relatedReportId: idFound.id,
        createdAt: hoursAgo(3.4),
      },
      {
        agentName: "IntakeAgent",
        action: "EXTRACT_FOUND",
        status: "SUCCESS",
        summary:
          'Flagged sensitive info on "Tan leather cardholder containing campus dining card" (Cafeteria) and redacted card numbers.',
        relatedReportId: walletFound.id,
        createdAt: hoursAgo(2.4),
      },
      {
        agentName: "MatcherAgent",
        action: "MATCH_PIPELINE",
        status: "SUCCESS",
        summary: `Paired 5 lost/found item pairs across Library, Student Center, Sports Complex, Main Auditorium, and Cafeteria (${idMatch.matchScore}%–${hpMatch.matchScore}% scores).`,
        relatedMatchId: idMatch.id,
        createdAt: hoursAgo(2.3),
      },
      {
        agentName: "VerifierAgent",
        action: "EVALUATE_TURN_2",
        status: "WARNING",
        summary:
          "Borderline confidence (62%) on Silver MacBook Pro claim — escalated to Student Center Safety Hub for staff check.",
        relatedMatchId: laptopMatch.id,
        createdAt: hoursAgo(8.7),
      },
      {
        agentName: "CoordinatorAgent",
        action: "ISSUE_CLAIM_PASS",
        status: "SUCCESS",
        summary:
          "Issued Claim Pass FP-849-X2K for Sony WH-1000XM5 Headphones at Main Auditorium Patrol Booth.",
        relatedMatchId: hpMatch.id,
        createdAt: hoursAgo(15.6),
      },
    ],
  });

  return {
    reportsCreated: 10,
    matchesCreated: 5,
    pairIds: {
      idMatchId: idMatch.id,
      laptopMatchId: laptopMatch.id,
      bottleMatchId: bottleMatch.id,
      hpMatchId: hpMatch.id,
      walletMatchId: walletMatch.id,
    },
  };
}
