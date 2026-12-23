# Sakan

[![CI](https://github.com/MostafaGaber135/Sakan/actions/workflows/ci.yml/badge.svg)](https://github.com/MostafaGaber135/Sakan/actions/workflows/ci.yml)

Sakan is a management platform for residential buildings and compounds. One workspace is one building or compound. Admins, the treasurer, staff and residents each see and do only what their role allows.

## Features

- **Workspaces, roles and invitations.** Four roles (admin, treasurer, staff, resident) backed by a single permission table that both the server and the UI read. Members join by email invitation, and a workspace can never lose its last admin.
- **Buildings, units and residents.** Several owners and tenants per unit, with one representative who votes for the unit. Residency history is kept when people move out.
- **Fees and the ledger.** Fixed or per-square-metre fee plans, monthly charges, payments with receipts, and a running statement per unit. The ledger is append-only.
- **Expenses and shared bills.** Bills can be split equally, by area or by number of occupants. Every resident sees where the money went.
- **Maintenance.** Requests move through a fixed set of states, can be assigned to staff, and carry comments and photos.
- **Announcements and polls.** Pinned announcements, and polls with one vote per unit whose results update live.
- **Emails and scheduled jobs.** Invitations, password reset, email verification and change, monthly charges on the 1st and payment reminders on the 10th.
- **Profile.** Photo, name, email, password, signed-in devices, and account deletion.
- **Activity log.** Admins see who did what: payments, expenses, role changes, residents, polls and more.

## Tech stack

| Area       | Choice                                                        |
| ---------- | ------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| Database   | PostgreSQL on Neon, Prisma 7 with the `pg` driver adapter     |
| Auth       | Better Auth (email and password, verification, reset)         |
| Validation | Zod 4                                                         |
| Files      | Vercel Blob (private store)                                   |
| Email      | Resend                                                        |
| Tests      | Vitest against a real PostgreSQL database                     |
| CI         | GitHub Actions                                                |
| Hosting    | Vercel, with Vercel Cron                                      |

## Design decisions

**Money is stored as integers.** Every amount is an integer number of piasters (1 EGP = 100 piasters), so there are no floating point errors. When a shared bill is split, a largest-remainder split makes the shares add up exactly to the bill.

**The ledger is append-only.** Charges are positive entries and payments are negative ones. A balance is the sum of a unit's entries, and nothing is ever edited or deleted. Financial rows use `onDelete: Restrict`, so history cannot disappear by accident.

**Scheduled jobs can run twice safely.** Monthly charges are unique per unit, type and period, and payment reminders are unique per unit and month. A job that runs twice, or two runs at the same moment, cannot double-charge a unit or send a reminder twice.

**Tenants are isolated in the query.** Every read and write is scoped by `workspaceId` inside the `where` clause, and conditional `updateMany` and `deleteMany` calls stop one workspace touching another's rows (IDOR). Visibility rules, such as a resident only seeing their own unit's requests, live in the same `where` clause.

**Concurrent writes are handled.** Rules like "at most 3 pinned announcements" and "keep the last admin" run in `Serializable` transactions. Serialization failures turn into a friendly "try again" message, and tests run competing writes in parallel to prove the rules hold.

**Uploads are private and checked.** Files go to a private Blob store and are only served through routes that check access first. The real file type is detected from its first bytes, so the file extension is never trusted. Responses send `nosniff`, and receipts and maintenance photos are never cached.

**There is a security layer in front of everything.**

- Sign-in, sign-up, password reset, password checks, email change, invitations and uploads are rate limited. The counters are kept in the database, so the limits hold across serverless instances, and an atomic upsert keeps concurrent attempts within the limit.
- The Better Auth HTTP endpoints the app only calls from Server Actions are disabled, so the rate limits cannot be bypassed.
- The app sends a Content Security Policy, HSTS and other security headers.

**Deleting an account anonymizes it.** The user's name, email, photo, sessions and memberships are removed, but payments and expenses they recorded stay in the books under "Deleted user".

## Getting started

Requirements: Node 26, pnpm 12, and two PostgreSQL databases: one for development and one named `sakan_test` for tests.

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
pnpm prisma migrate dev
pnpm prisma generate
pnpm test:db:migrate
pnpm dev
```

## Scripts

| Command                | What it does                                                |
| ---------------------- | ----------------------------------------------------------- |
| `pnpm dev`             | Start the dev server                                        |
| `pnpm build`           | Production build                                            |
| `pnpm lint`            | ESLint                                                      |
| `pnpm typecheck`       | Generate route types, then run `tsc`                        |
| `pnpm test`            | Run all tests once                                          |
| `pnpm test:db:migrate` | Apply migrations to the test database                       |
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

Only external services, Blob storage and email, are mocked.

## Scheduled jobs

Both jobs are defined in `vercel.json` and need `Authorization: Bearer <CRON_SECRET>`. The secret is compared in constant time, and the routes refuse every request when no secret is set.

| Route                         | Schedule (UTC)    | Job                                                      |
| ----------------------------- | ----------------- | -------------------------------------------------------- |
| `/api/cron/monthly-charges`   | 03:00 on the 1st  | Charge every unit of every workspace that has a fee plan |
| `/api/cron/payment-reminders` | 07:00 on the 10th | Email the residents of units that still owe money        |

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
```
