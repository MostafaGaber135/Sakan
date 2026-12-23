# Sakan

[![CI](https://github.com/MostafaGaber135/Sakan/actions/workflows/ci.yml/badge.svg)](https://github.com/MostafaGaber135/Sakan/actions/workflows/ci.yml)

Sakan is a management platform for residential buildings and compounds, in Arabic and English. One workspace is one building or compound. Admins, the treasurer, staff and residents each see and do only what their role allows.

**Live:** https://sakan-chi.vercel.app — try it without an account with the demo buttons on the sign-in page.

## Features

- **Workspaces, roles and invitations.** Four roles (admin, treasurer, staff, resident) backed by a single permission table that both the server and the UI read. Members join by email invitation, and a workspace can never lose its last admin.
- **Buildings, units and residents.** Several owners and tenants per unit, with one representative who votes for the unit. Residency history is kept when people move out.
- **Fees and the ledger.** Fixed or per-square-metre fee plans, monthly charges, payments with receipts, and a running statement per unit. The ledger is append-only, enforced by the database. A wrong payment or charge is cancelled with a linked opposite entry and a reason, and a cancelled month can be charged again by hand. A repeated payment request records one payment.
- **Residents see their own time.** A resident sees their unit's statement from the day they moved in (an admin can correct the date), with everything earlier as one carried-over balance. Admins and treasurers see everything.
- **Expenses and shared bills.** Bills can be split equally, by area or by number of occupants. Every resident sees where the money went.
- **Maintenance.** Requests move through a fixed set of states, can be assigned to staff, and carry comments and photos.
- **Announcements and polls.** Pinned announcements, and polls with one vote per unit whose results update live.
- **Emails and scheduled jobs.** Invitations, password reset, email verification and change, monthly charges on the 1st and payment reminders on the 10th.
- **Profile.** Photo, name, email, password, signed-in devices, and account deletion.
- **Activity log.** Admins see who did what: payments, cancelled charges, expenses, role changes, residents, polls and more.
- **Chat, notifications and the assistant.** Building and private chats, in-app and push notifications, and Sakai, an assistant (Claude) that answers questions from the data the person's role can already see.
- **Arabic and English.** Right-to-left Arabic and English throughout, with Cairo time and Arabic digits where they belong.
- **Public demo.** Two read-only demo buildings, one Arabic and one English, that refresh themselves and refuse every change.

## Tech stack

| Area       | Choice                                                        |
| ---------- | ------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| Database   | PostgreSQL on Neon, Prisma 7 with the `pg` driver adapter     |
| Auth       | Better Auth (email and password, verification, reset)         |
| Validation | Zod 4                                                         |
| Files      | Vercel Blob (private store)                                   |
| Email      | Resend                                                        |
| Tests      | Vitest against a real PostgreSQL database, Playwright         |
| CI         | GitHub Actions                                                |
| Hosting    | Vercel, with Vercel Cron                                      |

## Design decisions

**Money is stored as integers.** Every amount is an integer number of piasters (1 EGP = 100 piasters), so there are no floating point errors. When a shared bill is split, a largest-remainder split makes the shares add up exactly to the bill.

**The ledger is append-only.** Charges are positive entries and payments are negative ones. A balance is the sum of a unit's entries. A database trigger refuses every `UPDATE` and `DELETE` on ledger entries, and financial rows use `onDelete: Restrict`, so history cannot disappear by accident. Corrections are new entries: a cancellation points at the entry it cancels, and a unique index allows one cancellation per entry.

**Scheduled jobs can run twice safely.** A month's fee is unique per unit, period and version. The monthly job only writes version 0, so it never charges a unit twice, and never brings back a fee someone cancelled; charging that month again by hand writes the next version. Payment reminders are unique per unit and month.

**A payment is recorded once.** The payment form sends one idempotency key, made when it opens and reused for double clicks and retries. A repeat returns the payment already recorded; the same key with a different unit, amount or note is refused.

**Months follow Cairo time.** "Collected this month" and statement ranges run from midnight to midnight in Africa/Cairo, in winter and in summer time.

**Tenants are isolated in the query.** Every read and write is scoped by `workspaceId` inside the `where` clause, and conditional `updateMany` and `deleteMany` calls stop one workspace touching another's rows (IDOR). Visibility rules, such as a resident only seeing their own unit's requests, live in the same `where` clause.

**Concurrent writes are handled.** Rules like "at most 3 pinned announcements" and "keep the last admin" run in `Serializable` transactions. Serialization failures turn into a friendly "try again" message, and tests run competing writes in parallel to prove the rules hold.

**Uploads are private and checked.** Files go to a private Blob store and are only served through routes that check access first. The real file type is detected from its first bytes, so the file extension is never trusted. Responses send `nosniff`, and receipts and maintenance photos are never cached.

**There is a security layer in front of everything.**

- Sign-in, sign-up, password reset, password checks, email change, invitations and uploads are rate limited. The counters are kept in the database, so the limits hold across serverless instances, and an atomic upsert keeps concurrent attempts within the limit.
- The Better Auth HTTP endpoints the app only calls from Server Actions are disabled, so the rate limits cannot be bypassed.
- The app sends a Content Security Policy, HSTS and other security headers.

**Deleting an account anonymizes it.** The user's name, email, photo, sessions and memberships are removed, but payments and expenses they recorded stay in the books under "Deleted user".

## Getting started

Requirements: Node 24 (pinned in `engines`, and what CI and Vercel use), pnpm 12, and two PostgreSQL databases of your own: one for development (for example `sakan_dev`) and one named `sakan_test` for tests. Never point either at the live database.

```bash
pnpm install
cp .env.example .env
```

Fill in `.env`:

| Variable                               | Purpose                                                           |
| -------------------------------------- | ----------------------------------------------------------------- |
| `DATABASE_URL`                         | Development database                                              |
| `BETTER_AUTH_SECRET`                   | Random 32-byte secret (the command is in `.env.example`)          |
| `BETTER_AUTH_URL`                      | `http://localhost:3000` locally                                   |
| `BLOB_READ_WRITE_TOKEN`                | Vercel Blob token for photos and receipts                         |
| `RESEND_API_KEY`                       | Optional. Without it, emails are printed to the terminal          |
| `EMAIL_FROM`                           | Sender address for emails                                         |
| `CRON_SECRET`                          | Shared secret that protects the cron routes                       |
| `GOOGLE_CLIENT_ID`                     | Optional. With the secret, shows "Continue with Google"           |
| `GOOGLE_CLIENT_SECRET`                 | Optional. Google OAuth client secret                              |
| `ASSISTANT_DAILY_TOKENS_PER_WORKSPACE` | Optional. Daily Claude tokens per workspace (default 200000)      |
| `ASSISTANT_DAILY_TOKENS_TOTAL`         | Optional. Daily Claude tokens for all workspaces (default 500000) |
| `DEMO_ENABLED`                         | Optional. `true` shows the demo buttons (run `pnpm demo:seed`)    |

Create `.env.test` with a single `DATABASE_URL` that points at the `sakan_test` database. The test setup refuses to run against any other database.

Then run:

```bash
pnpm prisma generate
pnpm prisma migrate deploy   # applies migrations to the database in .env
pnpm test:db:migrate         # and to sakan_test
pnpm dev
```

Use `pnpm prisma migrate dev --create-only` to write a new migration, and read it before applying it. Never run `migrate reset` or `db push` against a database that holds data.

### Demo

Set `DEMO_ENABLED=true` and run `pnpm demo:seed` to create the two demo workspaces. The sign-in page then shows "Try as an admin" and "Try as a resident". Demo data refreshes itself on visits, and every change is refused.

## Scripts

| Command                | What it does                                                |
| ---------------------- | ----------------------------------------------------------- |
| `pnpm dev`             | Start the dev server                                        |
| `pnpm build`           | Production build                                            |
| `pnpm lint`            | ESLint                                                      |
| `pnpm typecheck`       | Generate route types, then run `tsc`                        |
| `pnpm test`            | Run all tests once                                          |
| `pnpm test:db:migrate` | Apply migrations to the test database                       |
| `pnpm test:e2e:seed`   | Fill `sakan_test` with the end-to-end data                  |
| `pnpm test:e2e`        | Run Playwright against the app on port 3100                 |
| `pnpm demo:seed`       | Create or refresh both demo workspaces (Arabic and English) |
| `pnpm format`          | Format with Prettier                                        |

## Tests

Services are tested against a real PostgreSQL database rather than mocks. Before each test, the helpers truncate every table.

The suite covers:

- permissions and tenant isolation;
- money parsing and splitting;
- the maintenance state machine;
- concurrent writes;
- scheduled jobs running twice;
- rate limits;
- the activity log.

- the append-only ledger, cancelled charges, repeated payments and what each resident may see.

Only external services, Blob storage and email, are mocked.

End-to-end tests use Playwright against a production build on port 3100 that reads `.env.test`:

```bash
pnpm test:db:migrate
pnpm test:e2e:seed
pnpm build
sh e2e/serve.sh        # in another terminal
pnpm test:e2e
```

`e2e/screens.spec.ts` opens every route as each role at 390 and 1440 px and checks that it loads, shows its heading, raises no errors and does not scroll sideways. `E2E_SCREENSHOTS=1` also saves full-page screenshots to `docs/screenshots`.

CI runs lint, type-check, Vitest and the build, and a second job runs Playwright, each against a throwaway PostgreSQL database.

## Deploying

Vercel runs `pnpm vercel-build` (`scripts/vercel-build.mjs`). It applies migrations with `prisma migrate deploy` only when `VERCEL_ENV` is `production`; preview deployments never migrate any database. Back up the database first, and keep migrations safe for the code that is still live while they run: add, don't rename or drop.

## Scheduled jobs

Both jobs are defined in `vercel.json` and need `Authorization: Bearer <CRON_SECRET>`. The secret is compared in constant time, and the routes refuse every request when no secret is set.

| Route                         | Schedule (UTC)    | Job                                                                                |
| ----------------------------- | ----------------- | ---------------------------------------------------------------------------------- |
| `/api/cron/monthly-charges`   | 03:00 on the 1st  | Charge every unit of every workspace that has a fee plan (never a cancelled month) |
| `/api/cron/payment-reminders` | 07:00 on the 10th | Email the residents of units that still owe money                                  |

To try a job locally:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/monthly-charges
```

## Project structure

```
prisma/              schema and migrations
src/app/             routes, pages and route handlers
src/components/      UI components
src/lib/             pure logic shared by server and UI (money, permissions, validators, emails)
src/server/
  actions/           Server Actions: auth check, validation, rate limits, activity log
  services/          business rules and database access
  jobs/              scheduled jobs
  auth/              Better Auth setup, session and permission guards
tests/               Vitest suites and helpers
e2e/                 Playwright tests, the end-to-end seed and the server script
scripts/             the Vercel build and the demo seed
```
