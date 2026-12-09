# FindPulse AI — Campus Lost & Found Agent Network

> **PromptWars-X-BIU** • Full-stack, Gemini-powered multimodal Lost & Found MVP built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **Prisma + SQLite**, and the official **`@google/genai`** SDK.

---

## Core Capabilities

1. **Multimodal Intake & Privacy Redaction (`IntakeAgent`)**
   - Supports **Report Lost Item** and **Report Found Item** flows with photo uploads, descriptions, campus zone selection, and timestamps.
   - Uses Gemini `gemini-2.5-flash` Structured Outputs + multimodal `inlineData` to extract `category`, `brand`, `colors`, `distinguishing_features`, `private_verification_details`, and `has_sensitive_info`.
   - Automatically masks/blurs `FOUND` items flagged with `has_sensitive_info` (ID cards, wallets, screens) on the public feed until ownership is verified, and strips `privateVerificationDetails` from all public API responses.

2. **Autonomous Spatio-Temporal + Semantic Matcher (`MatcherAgent`)**
   - Automatically evaluates every new report against open opposite-type reports.
   - Fuses **Gemini Embeddings (`text-embedding-004`) + Structured Output visual/semantic comparison** (`70%`) with a **Campus Zone Proximity & Time-Decay Score** (`30%`).
   - Surfaces `>= 65%` matches in the **Matches & Notifications** drawer with AI-generated `match_reason` explanations.

3. **Interactive Ownership Verifier (`VerifierAgent`)**
   - Dynamically generates 2–3 secret-safe ownership questions from hidden `privateVerificationDetails` without leaking the answers.
   - Evaluates multi-turn claimant replies, updates `verificationConfidence`, and transitions claims to `VERIFIED`, `ESCALATED_TO_DESK`, or `REJECTED`.

4. **Recovery Coordinator & Staff Dashboard (`CoordinatorAgent`)**
   - Generates a **Digital Claim Pass** with QR code (`FP-XXX-XXX`), nearest campus security desk recommendation, and a 5-stage recovery timeline (`Reported` → `Matched` → `Verified` → `Ready for Pickup` → `Returned`).
   - Includes a **Staff / Organizer Dashboard** for resolving `ESCALATED_TO_DESK` disputes and inspecting the live **Autonomous Agent Activity Log**.

---

## Google `@google/genai` & Agent Architecture

```mermaid
flowchart LR
  User["User / Finder / Claimant"] -->|Photo + Text + Zone + Time| API["Next.js App Router API (Zod Validated)"]
  API --> Intake["IntakeAgent\n(gemini-2.5-flash Multimodal + Structured Outputs)"]
  Intake -->|TTL Cache + Privacy Masking| DB[("SQLite via Prisma")]
  Intake --> Matcher["MatcherAgent\n(text-embedding-004 + Structured Outputs + Spatio-Temporal)"]
  Matcher -->|Match >= 65%| Drawer["Matches & Notifications Drawer"]
  Drawer --> Verifier["VerifierAgent\n(Multi-turn Secret-Safe Q&A)"]
  Verifier -->|VERIFIED >= 75%| Coord["CoordinatorAgent\n(Claim Pass QR + Desk + 5-Stage Timeline)"]
  Verifier -->|ESCALATED 45-74%| Staff["Staff / Organizer Dashboard"]
  Staff -->|Approve Override| Coord
```

---

The site : https://prompt-wars-x-biu.vercel.app/
