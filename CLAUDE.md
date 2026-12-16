# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Stasis is a hackathon platform (Hack Club) built with Next.js 16 (App Router) + React 19, Prisma 7 + PostgreSQL, Better Auth for OAuth (Hack Club Auth, GitHub, Hackatime), and Tailwind CSS 4. It features project management with design/build review workflows, gamification (badges, currency economy), and integrations with Airtable (RSVPs), AWS S3 (uploads), Slack (profile pictures), and Loops (email).

## Commands

Package manager: **bun**. Local dev: `./dev.sh` (starts Postgres in Docker + dev server). Always run `bun run build` after code changes to verify no build errors. No test framework configured. Playwright screenshots go in `/tmp`.

## Deploy

Production runs on **Orchard**, which builds the app from GitHub `main` using the `Dockerfile` at the repo root (Orchard uses the project-level `dhi.io` registry credential for base image pulls). There is no GitHub Actions image build. Deploy/rebuild via the Orchard dashboard or CLI (`orchard deploy rebuild <deployment-id>`). Not Vercel.

## Architecture

### Structure

- **Components**: Live under `app/components/`, not a top-level `components/` directory

### Routing & API

- **App Router**: All pages under `app/` using Next.js App Router conventions
- **API routes**: RESTful under `app/api/` — key domains: `projects`, `discover`, `user`, `admin`, `currency`, `upload`, `rsvp`, `badges`
- **Middleware** (`proxy.ts`): Adds security headers (CSP, X-Frame-Options) and optional basic auth for staging

### Auth & Permissions

- **Better Auth** configured in `lib/auth.ts` with three OAuth providers (HCA, Hackatime, GitHub)
- Client-side auth helpers in `lib/auth-client.ts`
- Role-based access: `lib/permissions.ts` (ADMIN, REVIEWER roles)
- Admin route protection: `lib/admin-auth.ts`

### Database

- **Prisma** with `@prisma/adapter-pg` for connection pooling — singleton client in `lib/prisma.ts`
- Schema in `prisma/schema.prisma` — key models: User, Project, WorkSession, ProjectSubmission, BOMItem, CurrencyTransaction, UserRole, AuditLog
- Currency ledger is append-only; balance derived from SUM of entries (`lib/currency.ts`)

### Key Business Logic (in `lib/`)

- `currency.ts` — Append-only bits ledger (entries created at build approval based on project tier)
- `tiers.ts` — Five-tier project system (25–400 bits), 350-bit qualification threshold
- `badges.ts` — 16 hardware achievement badge definitions (I2C, SPI, WiFi, CAD, etc.)
- `airtable.ts` — RSVP CRUD and referral tracking
- `audit.ts` — Audit logging for sensitive actions
- `sanitize.ts` — HTML sanitization with DOMPurify
- `pii.ts` — AES-256-GCM encryption/decryption for User PII fields (address, birthday)

### Project Workflow

Projects go through: Design stage (submit → review → approve/reject) → Build stage (work sessions with time tracking → review → approve). Bill of Materials items have their own review cycle. Submissions use a `ReviewClaim` lock with expiry to prevent concurrent reviews.

### Pre-Launch Mode

When `NEXT_PUBLIC_PRELAUNCH_MODE=true`, the site shows RSVP-only mode with referral tracking and signup counts.

## Environment

Copy `.env.example` for required variables. Key ones: `DATABASE_URL`, `BETTER_AUTH_SECRET`, OAuth client IDs/secrets (HCA, Hackatime, GitHub), `AIRTABLE_API_KEY`, S3 credentials, `SLACK_BOT_TOKEN`.

- `READONLY_PRODUCTION_DATABASE_URL` (already exported to Claude's shell via `.claude/settings.local.json`): read-only prod replica. Use it for real user/project/streak/currency questions — local DB is usually empty. Safe to query freely, never write. Retry once on "Connection refused".
- `STASIS_PROD_ATTENDANCE_DATABASE_URL` (already exported via `.claude/settings.local.json`): prod superuser-on-the-primary connection scoped to the `claude_attendance` role — `SELECT` everywhere, `INSERT`/`UPDATE`/`DELETE` only on `attendance_candidate`, `attendance_comms_entry`, `attendance_audit_entry`, `attendance_reminder`. Use this (not the readonly URL) when an attendance task needs to write rows. Set `createdById` to the requesting user's id rather than leaving it NULL so audit attribution survives.
- `STASIS_PROD_AIRTABLE_BASE_ID` (already exported via `.claude/settings.local.json`): the Airtable base ID (`appRMw1ya4lnaYsGv`) for the prod "YSWS - Stasis (PROD)" base. Query it via the `mcp__claude_ai_Airtable__query` tool. Key tables: `rsvps`, `nps_1`, `ysws_project_submission`, `ysws_config`.

## Looking Up a User by Slack ID

Slack profile URLs look like `https://hackclub.enterprise.slack.com/team/U0A2SJ7B739` — the `U…` segment is `user.slackId` in our DB. To resolve and inspect a user (including Tamagotchi streak state) in one round trip against the prod read replica:

```bash
psql "$READONLY_PRODUCTION_DATABASE_URL" <<'SQL'
SELECT u.name, u.email, u."slackId"
FROM "user" u WHERE u."slackId" = 'U0A2SJ7B739';

SELECT ws.id, ws."createdAt", ws."effectiveDate",
       (ws.content IS NOT NULL AND TRIM(ws.content) <> '') AS has_journal
FROM work_session ws
JOIN project p ON p.id = ws."projectId"
JOIN "user" u ON u.id = p."userId"
WHERE u."slackId" = 'U0A2SJ7B739'
  AND p."deletedAt" IS NULL
  AND ws."createdAt" >= '2026-03-26'  -- a day before TAMAGOTCHI_EVENT.START
  AND ws."createdAt" <  '2026-04-15'  -- a day after TAMAGOTCHI_EVENT.END
ORDER BY ws."createdAt";

SELECT date, "grantedAt"
FROM streak_grace_day
WHERE "userId" IN (SELECT id FROM "user" WHERE "slackId" = 'U0A2SJ7B739')
ORDER BY date;
SQL
```

Notes:
- A day "counts" toward the Tamagotchi streak when it has at least one work session whose `content` is non-empty (the journal entry — see `app/api/tamagotchi/status/route.ts`).
- **Do NOT filter on `effectiveDate` directly.** That column was added partway through the event, so older sessions have `effectiveDate IS NULL` and the API falls back to computing the date from `createdAt` + the viewer's TZ (`app/api/tamagotchi/status/route.ts:88`, `lib/tamagotchi.ts` `getEffectiveDate`). Filtering on `effectiveDate BETWEEN ...` will silently drop those sessions and undercount the user's real activity. Always filter on `createdAt` and bucket the rows in your head (or in a CASE) using `effectiveDate` when present, otherwise the user's TZ applied to `createdAt`.
- The event date range (`2026-03-27`–`2026-04-13`) is hard-coded in `lib/tamagotchi.ts` (`TAMAGOTCHI_EVENT.START` / `END`); update the SQL above if those constants change. Pad the `createdAt` window by ±1 day to catch sessions whose effective date falls in-window after the 30-min post-midnight grace.
- There is no `timezone` column on `user`. If you need to bucket NULL-`effectiveDate` rows precisely, ask the user what TZ the person is in (or check whether the rows are far enough from midnight UTC that the answer is unambiguous under any plausible TZ).
- Grace days are stored in `streak_grace_day` and are granted via `POST /api/admin/tamagotchi/grace-day` (`app/api/admin/tamagotchi/grace-day/route.ts`); there is no admin UI for it.

## Granting Admin Roles Locally

To grant a user the ADMIN role in a local dev database:

```bash
psql "postgresql://postgres:postgres@localhost:5432/stasis" -c "
INSERT INTO user_role (id, \"userId\", role, \"grantedAt\")
SELECT gen_random_uuid()::text, id, 'ADMIN', now()
FROM \"user\"
WHERE email = 'USER_EMAIL_HERE'
AND id NOT IN (SELECT \"userId\" FROM user_role WHERE role = 'ADMIN');
"
```

Note: The `user_role` table uses camelCase column names (`userId`, `grantedAt`) due to Prisma conventions.

## Granting Bits (Currency) Locally

To grant bits to a user in the local dev database:

```bash
psql "postgresql://postgres:postgres@localhost:5432/stasis" -c "
INSERT INTO currency_transaction (id, \"userId\", amount, type, \"balanceBefore\", \"balanceAfter\", note, \"createdAt\")
SELECT
  gen_random_uuid()::text,
  u.id,
  AMOUNT_HERE,
  'ADMIN_GRANT',
  COALESCE((SELECT SUM(amount) FROM currency_transaction WHERE \"userId\" = u.id), 0),
  COALESCE((SELECT SUM(amount) FROM currency_transaction WHERE \"userId\" = u.id), 0) + AMOUNT_HERE,
  'Manual grant via CLI',
  now()
FROM \"user\" u
WHERE u.email = 'USER_EMAIL_HERE';
"
```

Replace `USER_EMAIL_HERE` with the user's email and `AMOUNT_HERE` with the number of bits to grant. The currency ledger is append-only — balance is derived from `SUM(amount)` across all entries for a user.

## Database Migrations

Never AI-generate migration files. Always use `npx prisma migrate dev --name <descriptive_name>` to create migrations — this requires a running database. Always include a descriptive `--name` flag (e.g., `--name add_shop_items_table`) so the migration folder is clearly named. If the database is not available, instruct the user to run the migration themselves.

## Code style

- Use `Readonly<>` for component prop types
- Sanitize user input in API routes: `sanitize(body.x)` for plain text, `sanitizeHtml(body.x)` for HTML (both from `@/lib/sanitize`)

## Design Context

Full brief in `.impeccable.md`. Short version:

- **Aesthetic:** retrofuturistic single-color console — Fallout Pip-Boy, e-ink, amber CRT. Warm monochrome *display surface*, not paper. Three words: *serialized, instrumented, warm*. Audience is dual-cohort teens 13–18 (welcoming beginners, respecting experts — no cartoon gamification).
- **Theme:** light mode default (cream readout + brown ink + orange accent). Dark mode is a deliberate *room* on starter-projects and admin — orange-on-dark-brown, a single-phosphor display, never cyan-on-black.
- **Palette (60-30-10):** cream `#F5F3EF`/`#EBE8E0`/`#D5CCB7` carries, brown `#3B3026`/`#403529` grounds, orange `#D95D39`/`#E86A3A` is the only saturated accent — only when it *means* something (CTA, selection, live state).
- **Fonts:** Space Grotesk (body), Departure Mono (signature pixel display — readouts, serials, labels), Libre Barcode 128 & 39 (decorative strips). Departure Mono is the brand voice.
- **Reuse, don't reinvent:** `MagneticCorners`, `NoiseOverlay`/`PlatformNoiseOverlay` (display grain, not paper), `DottedLine`, `HoverScramble`, `ASCIIArt`, barcode strips, inspection-stamp status pills.
- **Reference surfaces:** landing page (`app/page.tsx`) and starter projects page (`app/starter-projects/page.tsx`) are the bar — pull from these, not nearby pages.

**Hard rules:**

- **No rounded corners.** Sharp edges everywhere by default. Circles only when geometry truly demands it (avatars, true dots).
- **Departure Mono size discipline.** Pixel font — different sizes produce misaligned mixels. Ideally 1–2 sizes per surface; build hierarchy via weight, letter-spacing, CAPS, color contrast, spacing, rules, and inversion.
- **Console, not parchment.** Grain is a display artifact, not paper texture. Borders are hairline or dashed. Never `backdrop-blur` as decoration.
- **Instrumented corners, not nested cards.** Prefer bracket framing and composition over box-in-box.
- **Retro as craft, not costume.** No CRT scanlines, no Win95 chrome, no fake-phosphor glow.

**Absolute bans** (AI tells): gradient text, `border-left: >1px` accent stripes, SaaS purple-to-blue gradients, glassmorphism as decoration, cyan-on-black dark mode.
