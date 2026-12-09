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

## Quickstart

1. **Install dependencies & initialize SQLite:**
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   ```

2. **Configure environment (optional for Fallback Demo Mode):**
   Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey):
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   DATABASE_URL="file:./dev.db"
   ```
   > If `GEMINI_API_KEY` is unset, all agents gracefully run in deterministic **Fallback Demo Mode** so demos never crash.

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) and click **Load Hackathon Demo Data** to seed 5 realistic lost/found pairs (including masked ID/Wallet items, an escalated laptop dispute, and a live Claim Pass QR).

---

## Verification Commands

```bash
npm run lint        # ESLint (next/core-web-vitals + typescript)
npx tsc --noEmit    # Strict TypeScript typecheck
npm test            # Offline Vitest unit & agent-pipeline integration suite
npm run build       # Prisma generate + production Next.js build
```

---

## Cloud Deployment (Vercel)

1. Push this repository to GitHub (`.env*`, `node_modules`, and `*.db` are excluded in `.gitignore`).
2. Import the repo in [Vercel](https://vercel.com/new).
3. Add the following **Environment Variables** in the Vercel Project Settings:
   - `GEMINI_API_KEY` *(optional for Fallback Demo Mode; required for live Gemini 2.5 Flash & Embeddings)*
   - `DATABASE_URL` *(e.g. a hosted PostgreSQL URL from Neon/Supabase/Vercel Postgres if switching `provider` to `"postgresql"` in `prisma/schema.prisma`, or `file:/tmp/dev.db` for ephemeral serverless demo SQLite)*
4. Deploy — `postinstall` and `build` automatically run `prisma generate && next build`.

