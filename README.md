# ArthaSetu — Your Voice, Your Money, Your Financial Memory

**ArthaSetu** (*"Bridge to Money"* / *Financial Bridge*) is a calm, voice-first conversational financial memory platform built for everyday users in India. It helps people remember not just what they spent, but **who owes whom, what bills are coming due, what is overdue, and how savings goals are progressing**—without asking for bank passwords, UPI PINs, or OTPs.

---

## Core Financial Guarantees

Every calculation across voice capture, Q&A, the timeline, and dashboard visualizations derives from a single canonical **Financial Memory Engine** (`src/engine/memoryEngine.ts`):

1. **Completed Spending ≠ Unpaid Commitments:** Upcoming, due-soon, and overdue bills are tracked separately and never counted as spent until explicitly settled.
2. **Income ≠ Borrowed Money or Loan Repayments:** Money borrowed from someone and repayments received from someone who owed you never inflate income.
3. **Money Lent ≠ Money Borrowed:** Receivables (*owed to you*) and payables (*you owe*) are tracked independently and never netted into one misleading balance.
4. **Relationship-Aware Ledger:** Settling an open commitment marks it `Paid`, links exactly one completed expense (preventing double-counting), and schedules the next recurring cycle when applicable. Repayments link directly to the underlying loan and update remaining balances.
5. **Confirmation Before Persistence:** Every financial write parsed from voice or text passes through an explicit **Preview → Edit → Confirm / Cancel** step and triggers targeted clarification on ambiguous amounts, people, or goals.
6. **Deterministic, Grounded Q&A:** Conversational answers (`src/engine/financialQA.ts`) are computed strictly from stored records—never invented or hardcoded—and explicitly state when information has not been recorded.

---

## Implemented Architecture & Features

- **Design Identity & Navigation (`src/components/layout/AppShell.tsx`, `src/components/brand/ArthaSetuLogo.tsx`):** Calm warm-neutral canvas (`#FAF9F5`) with deep forest-green (`#114B3A`) accents, Plus Jakarta Sans typography, tabular INR (`₹`) formatting, and 9 workspace sections across desktop sidebar and mobile bottom navigation.
- **Voice-First Conversational Capture (`src/engine/intentParser.ts`, `src/components/sections/TalkToArthaSetuSection.tsx`):** Browser `Web Speech API` transcription (`en-IN`, `hi-IN`, `te-IN`, `ta-IN`, `kn-IN` when supported by the browser) with automatic manual text fallback, disambiguation prompts, and mandatory confirmation.
- **Deterministic Financial Q&A (`src/engine/financialQA.ts`, `src/components/shared/FinancialAnswerCard.tsx`):** Answers spending, category, largest expense, upcoming/overdue commitment, lending/borrowing/recovery, savings, and 6-part connected summary queries in both **Talk to ArthaSetu** and **Financial Memory**.
- **Financial Memory Timeline (`src/engine/timelineEngine.ts`, `src/components/sections/ActivityHistorySection.tsx`):** Live chronological projection and **Relationship Chains** view (loans ↔ repayments, recurring bills ↔ settlements, savings goals ↔ contributions) with date, custom range, category, status, and search filters.
- **Dashboard Visualizations (`src/engine/dashboardAnalytics.ts`, `src/components/dashboard/DashboardVisualizations.tsx`):** Completed-only category donut breakdown, separate Income vs. Completed Expenses grouped bar chart, Overdue vs. Upcoming commitment meter, independent Lent vs. Borrowed progress tracks, and contribution-backed Savings progress.
- **Persistent User Storage, Auth & Isolation (`src/server/storage.ts`, `src/server/auth.ts`, `src/server/memoryService.ts`):**
  - Salted `crypto.scryptSync` password hashing (`timingSafeEqual` verification).
  - HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` session cookies (`Secure` automatically enabled over HTTPS).
  - CSRF / Origin & `Sec-Fetch-Site` verification on all state-changing endpoints (`POST` / `PATCH`).
  - Strict per-user `FinancialMemoryState` isolation keyed by verified session `userId` (`401` when unauthenticated, `403` on cross-user access attempts).
  - Server-side validation through `memoryEngine.ts` inside serialized atomic file transactions (`ARTHASETU_DATA_DIR/arthasetu-store.json`).

---

## Demo Mode vs. Private Account Mode

| Mode | Where Data Lives | Initial Data | Purpose |
| :--- | :--- | :--- | :--- |
| **Sample / Demo Mode** | Browser `localStorage` (`arthasetu.memory.v2`) | Realistic Indian sample profile (**Aarav**) | Immediate exploration & guided walkthrough with one-click **Reset demo** |
| **Private Account Mode** | Server-side isolated storage (`data/arthasetu-store.json`) | Empty personal memory (optional opt-in copy of local Demo entries on signup) | Persistent, multi-user isolated personal financial memory across refreshes & restarts |

Signing out clears the `HttpOnly` session cookie and switches back to the local Demo sandbox without ever leaking authenticated records into `localStorage`.

### Evaluator Demo Walkthrough (6 Steps)

On **Home / Overview** in Demo Mode, the **Realistic Demo Walkthrough** card guides you through the full live cycle:

1. **Log an everyday expense:** `"I spent ₹180 on auto and metro today."`
2. **Record a partial loan repayment:** `"Ravi returned ₹500 today."` (reduces Ravi's ₹2,000 loan to ₹1,500 without inflating income)
3. **Settle an upcoming bill:** `"I paid my electricity bill."` (settles ₹1,500 Electricity Board once, adds one linked expense, schedules next monthly cycle)
4. **Add a savings contribution:** `"Add ₹1,500 to my Laptop savings goal today."`
5. **Ask connected Q&A:** `"Give me a summary of my financial situation."`
6. **Inspect Relationship Chains & Dashboard:** Open **Activity / History** (`Relationship Chains`) and **Home / Overview** visualizations.

Baseline demo data (`src/data/sampleMemory.ts`, reference date `2026-11-29`):
- Completed expenses: Groceries `₹300` (Nov 29), Transport `₹150` (Nov 27), Food `₹250` (Nov 25), Groceries `₹1,200` (Oct 18), Utilities `₹450` (Oct 12)
- Completed income: Part-time work `₹5,000` (Nov 24), `₹4,500` (Oct 25)
- Commitments: Electricity Board `₹1,500` (Due soon · Dec 4), House Rent `₹8,000` (Upcoming · Dec 5), Community Water Maintenance `₹450` (Overdue · Nov 24), Mobile Plan `₹299` (Paid · Nov 18)
- Exchanges: Lent `₹2,000` to Ravi (Pending), Borrowed `₹3,000` from Priya (Pending), Lent `₹800` to Kiran (Repaid in full on Nov 19)
- Savings Goal: Laptop `₹5,000` saved of `₹20,000` (`25%` across 2 contributions)

---

## Local Development Setup

### Prerequisites
- Node.js `20+` and `npm`

### Run Locally

```bash
npm install
cp .env.example .env   # optional — application starts cleanly even without .env
npm run dev
```

Open `http://localhost:3000`.

### Verification Scripts

```bash
npm test                                  # Run all 8 engine & server test suites
npm run typecheck                         # Run TypeScript strict typecheck (tsc --noEmit)
npm run build                             # Standard production build
NEXT_OUTPUT_STANDALONE=true npm run build # Standalone production build (used by Docker)
npm start                                 # Start standard production server on 0.0.0.0:3000
```

---

## Docker Compose Setup

No secrets or external API keys are required to run ArthaSetu.

```bash
cp .env.example .env   # optional: set ARTHASETU_SESSION_SECRET (>= 32 random chars)
docker compose up --build
```

- App listens on `http://localhost:3000`
- Healthcheck endpoint: `GET /api/health`
- Persistent user & financial memory storage is mounted to the named volume `arthasetu_data` (`/app/data`)
- If `ARTHASETU_SESSION_SECRET` is omitted, the server automatically generates and persists a 256-bit secret in `/app/data/.session-secret` (`0o600`) so sessions stay valid across container restarts without crashing.

---

## API Overview

- `GET /api/health` — Storage readiness, engine status, and secret configuration status (boolean only)
- `GET /api/auth/session` — Current session status (`demo` vs `authenticated`)
- `POST /api/auth/register` — Create isolated user account (with optional validated demo snapshot import)
- `POST /api/auth/login` — Authenticate via scrypt-verified credentials and set signed `HttpOnly` cookie
- `POST /api/auth/logout` — Clear session cookie
- `PATCH /api/auth/preferences` — Persist authenticated user preferences
- `GET /api/memory` — Retrieve authenticated user's isolated `FinancialMemoryState`
- `POST /api/memory/mutate` — Server-validated mutation executed exclusively via `memoryEngine.ts`
- `GET /api/memory/summary?period=...` — Canonical summary, dashboard analytics, and integrity verification
- `GET /api/memory/timeline` — Filtered chronological timeline and relationship chains
- `POST /api/memory/qa` — Deterministic Q&A over the authenticated user's stored records

---

## Known Limitations

- **Speech Recognition Availability:** Live microphone dictation uses the browser's `Web Speech API`; browsers or environments without Web Speech API support seamlessly fall back to manual text entry.
- **Single-Node Storage:** Persistence uses an atomic file-backed JSON store (`arthasetu-store.json`), which is well suited for single-container deployments (`docker compose up`) rather than multi-node horizontal scaling.
- **No External Banking Integrations:** By design, ArthaSetu never connects to bank accounts or asks for UPI/banking credentials.
- **Docker Verification:** Successfully tested locally on Windows using Docker Desktop 4.100.1, Docker Engine 29.9.3, and Docker Compose 5.7.1. The image built successfully, the container reached healthy status, `/api/health` returned `status: ok` with storage and session secret configured, and a Private Account test record persisted after a container restart.
