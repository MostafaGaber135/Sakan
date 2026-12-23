# Sakan testing guide

How to verify Sakan end to end without prior context: what the product does, how to run it against
safe test data, what each role can do, and a regression checklist. It is written for developers
and for AI coding assistants. Report only what was actually run and observed.

## 1. Ground rules

- **Next.js 16.5 differs from older releases.** Read the matching page in
  `node_modules/next/dist/docs/` before writing Next.js code.
- **Test only against `sakan_test`.** Every server started for testing reads `.env.test` (see §3).
  The test setup and the end-to-end seed refuse any other database.
- Committing, pushing, deleting data and sending real email happen only on request.
- A `next build` on Windows occasionally fails with an out-of-memory error; running it again
  usually succeeds.
- Commit messages follow Conventional Commits.

## 2. Stack

| Area       | What                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------- |
| Framework  | Next.js 16.5 App Router, React 19.3, React Compiler, Turbopack                                     |
| Data       | Prisma 7.10 (`@prisma/adapter-pg`), Postgres on Neon; client generated into `src/generated/prisma` |
| Auth       | better-auth 1.7, email + password and Google; own UI in `src/app/(auth)`                           |
| Email      | Resend (`src/server/email.ts`); HTML templates in `src/lib/email-layout.ts` + `src/lib/emails.ts`  |
| Files      | Vercel Blob, private (`src/server/storage.ts`), served through auth-checked routes                 |
| Styling    | Tailwind CSS v4 (`src/app/globals.css`: `@theme`, `@utility`, `@custom-variant`)                   |
| Motion     | `motion` 14 via `LazyMotion` with `domMax` + `m` (see `docs/motion-notes.md`)                      |
| Validation | zod 4 schemas in `src/lib/validators/*`, shared by server actions and `useFormValidation`          |
| Tests      | Vitest 5 (unit + service tests on the test database), Playwright (`e2e/`)                          |
| Hosting    | Vercel (`https://sakan-chi.vercel.app`); crons in `vercel.json`                                    |

Layering: pages (Server Components) → server actions in `src/server/actions` → services in
`src/server/services` → Prisma. Pure logic lives in `src/lib` and is unit-tested in `tests/lib`.

## 3. Commands

```sh
pnpm lint          # ESLint
pnpm typecheck     # next typegen && tsc --noEmit
pnpm test          # Vitest: tests/lib (pure) + service tests on sakan_test (empties it)
pnpm build         # production build
```

End-to-end run, always on `.env.test`:

```sh
pnpm test:e2e:seed   # empties every table of sakan_test, inserts the fixtures, resets rate limits
pnpm build
sh e2e/serve.sh      # production server on port 3100 against sakan_test (another terminal)
pnpm test:e2e        # all Playwright specs
```

Things to know:

- `pnpm test` empties the test database. **Seed again before a browser run**, otherwise sign-ins
  fail with "Email or password is incorrect".
- Sign-in is rate limited (10 per 10 minutes per IP and per email). Seeding clears the counters.
- Rebuilding while `next start` runs breaks that server (missing chunks, 500 and MIME errors).
  Stop it, build, then start it again.
- Background servers can outlive the terminal that started them. Before starting one, check the
  port and stop only a process whose command line is this repository's `next start`.
- With `RESEND_API_KEY` empty, emails are printed to the server log instead of sent, so
  verification and reset links can be copied from there. A production build prints the body only
  when `EMAIL_LOG_BODIES=true`, which `e2e/serve.sh` sets. Never set it on Vercel.
- `E2E_SCREENSHOTS=1` makes `e2e/screens.spec.ts` save screenshots to `docs/screenshots/`, which
  git ignores.

## 4. Environment variables

| Name                    | Purpose                                             | Production value                                                                                    |
| ----------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | Postgres connection                                 | production Neon URL                                                                                 |
| `BETTER_AUTH_SECRET`    | signs sessions and tokens                           | 32 random bytes                                                                                     |
| `BETTER_AUTH_URL`       | base of every link in emails, auth `baseURL`        | `https://sakan-chi.vercel.app` (the fallback when unset, see `src/lib/app-url.ts`)                  |
| `RESEND_API_KEY`        | sends email; empty → log only (warns in production) | Resend key                                                                                          |
| `EMAIL_FROM`            | sender                                              | an address on a **verified Resend domain** (`onboarding@resend.dev` only reaches the account owner) |
| `BLOB_READ_WRITE_TOKEN` | avatars, receipts, maintenance photos               | added by Vercel when the Blob store is linked                                                       |
| `CRON_SECRET`           | protects `/api/cron/*` (`Authorization: Bearer …`)  | random secret                                                                                       |

The README lists the optional variables (Google sign-in, assistant limits, demo).

## 5. Test data (`e2e/seed.test.ts`)

Every seeded user has the password `password123` and a confirmed email. It predates the current
password rules, which apply only to new passwords. All names and addresses are invented.

<!-- trunk-ignore(markdownlint/MD060) -->

| Person             | Email                         | Role in Nile Tower | Unit                                              |
| ------------------ | ----------------------------- | ------------------ | ------------------------------------------------- |
| Mostafa Gaber      | `mostafa.gaber@example.com`   | ADMIN              | A-301 owner, **representative**                   |
| Mariam Adel        | `mariam.adel@example.com`     | TREASURER          | B-201 owner, representative                       |
| Ahmed Samir        | `ahmed.samir@example.com`     | STAFF              | —                                                 |
| Hassan Fathy       | `hassan.fathy.nt@example.com` | STAFF              | —                                                 |
| Laila Gaber        | `laila.gaber@example.com`     | RESIDENT           | A-301 owner, **not** representative — cannot vote |
| Karim Mansour      | `karim.mansour@example.com`   | RESIDENT           | A-101 owner, representative                       |
| Nour El-Sayed      | `nour.elsayed@example.com`    | RESIDENT           | A-101 tenant                                      |
| + 9 more residents | see the seed file             | RESIDENT           | A-102 … B-302                                     |

- Workspaces: **Nile Tower, Zamalek** (2 buildings, 12 units, fee plan 12.50 EGP/m², charges
  2026-06…2026-11, payments, expenses, 3 pinned announcements, maintenance requests with
  comments, two open polls and one closed). **Block 14, Madinaty**: Mostafa is only a RESIDENT
  there, which makes it useful for permission checks.
- Invitations: `/invitations/seed-token-1` (valid, `youssef.hany@example.com`) and
  `/invitations/seed-token-2` (expired).
- The app's "today" is in Cairo time. The data is built around November 2026.

## 6. Roles and permissions (`src/lib/permissions.ts`)

| Permission                                                | ADMIN | TREASURER |     STAFF     |             RESIDENT              |
| --------------------------------------------------------- | :---: | :-------: | :-----------: | :-------------------------------: |
| workspace settings, invite / change role / remove members |   ✓   |           |               |                                   |
| buildings, units, link residents                          |   ✓   |           |               |                                   |
| fee plan, record payments, record expenses                |   ✓   |     ✓     |               |                                   |
| see every maintenance request                             |   ✓   |           |       ✓       |     own units + common areas      |
| manage maintenance (assign, status)                       |   ✓   |           | assigned work |                                   |
| announcements, polls                                      |   ✓   |           |               | read / vote (representative only) |
| activity log                                              |   ✓   |           |               |                                   |

Check both sides for every role: the UI hides what the role can't do, **and** the server action
refuses it when called directly. A hidden button is not authorization.

## 7. Routes

Public: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/invitations/[token]`,
`/privacy`, `/offline`, `/manifest.webmanifest`, `/icon/{32,192,512}`, `/apple-icon`, `/sw.js`.
Development only (404 in production): `/dev/emails`, `/dev/emails/[name]` — a preview of every
email template.

Signed in: `/` (workspaces), `/onboarding`, `/profile`, `/notifications`, and under `/workspaces/[id]`: dashboard,
`members`, `units`, `units/[unitId]/statement`, `finance` (+ `balances.csv`), `expenses`,
`maintenance`, `maintenance/[requestId]`, `announcements`, `polls`, `polls/[pollId]`, `chat`,
`audit` (+ `activity.csv`), `search`, `attachments/[id]`. API: `/api/auth/*`,
`/api/cron/monthly-charges`, `/api/cron/payment-reminders`, `/api/users/[id]/avatar`.

Dialogs open through the URL (`?dialog=…`, keys in `src/lib/dialogs.ts`), for example `invite`,
`add-building`, `add-unit`, `edit-unit`, `report`, `assign`, `edit-announcement`, `new-poll`,
`create-workspace`, `record-expense`.

## 8. Feature walkthrough

### Accounts

1. **Sign up** (`/sign-up`): every field is validated inline on blur and on submit (name ≥ 2,
   valid email, password rules, confirmation matches). The password field has a visibility toggle
   and a live checklist (8+ characters, upper and lower case, a number; a symbol is recommended).
   On success the page shows **"Check your inbox"**, no session is created, and `/` redirects to
   sign-in.
2. **Verification**: opening the `verify-email` link signs the user in and returns them to the
   original `next` page. Signing in before verifying shows **"Confirm your email first"** and sends
   a fresh link. "Resend link" is rate limited. An address that already has an account sees the
   same "check your inbox" screen, so accounts can't be enumerated.
3. **Sign in**: a wrong password shows an inline error and keeps the typed password. Rate limited
   after 10 attempts.
4. **Forgot / reset password**: a generic "check your inbox"; the link is valid for 1 hour; the
   reset form applies the same rules; afterwards a **"password changed"** email is sent and other
   sessions are revoked.
5. **Profile** (`/profile`): name (validated), photo (cropped to a centred square before upload,
   initials when the image fails), change email (confirmation email), change password (current +
   rules + confirmation, other devices signed out, notification email), devices list, delete
   account (type DELETE + password; blocked while the user is the last admin of a workspace).
6. **Sign out** from the account menu → `/sign-in`, session gone.
7. **Notifications** (`/notifications`, the bell in the top bar): a new maintenance request
   notifies admins and staff; an assignment notifies the assignee; a status change or comment
   notifies the reporter and the assignee, never the person who acted. Opening one marks it read
   and opens the request; notifications from a workspace the user left are hidden.
8. **Theme**: **Light** by default; the account menu offers Light / Dark / System.

### Workspace (admin unless noted)

- **Workspaces home**: list with balances and role, pagination (5 per page), invitations banner,
  Create workspace dialog.
- **Dashboard**: stat strip (fund, owed, expenses, collected), expenses by category, units that
  owe, pinned announcements, quick links.
- **Members**: table and mobile list, search, role filter, pagination, change role, remove, Invite
  dialog, pending invitations with renew and revoke.
- **Units**: building tabs, pagination, side panel with residents, Add building / Add unit / Edit
  unit dialogs. A unit's name links to its statement.
- **Finance**: fee plan (fixed per unit or per m², with a confirmation that shows the old rate, the
  new rate and the new total), monthly charges (idempotent per month), unit balances (filters,
  sort, pagination, CSV export), Record payment. With no units it shows an empty state that links
  to Units.
- **Expenses**: month switcher, stats, a **Record expense** dialog with a live split preview (none
  / equal / by area / by occupants — shares always add up to the bill), paginated table, category
  card.
- **Statement** (`units/[id]/statement`): running balance, date ranges, receipts, record payment,
  cancelled charges with their reason. Residents see their own time only.
- **Maintenance**: filters (status, location, priority, assignee), pagination, report dialog,
  detail page with timeline, comments, photos, assignment and status changes.
- **Announcements**: create, pin (at most 3), edit, delete, emails to members, pagination.
- **Polls**: create, vote as a **representative** (Mostafa for A-301, Karim for A-101), change the
  vote until the poll closes, results with majority or plurality, closed polls paginated.
- **Activity log**: filters, older entries, CSV. Payments, expenses, fee plans and charges are
  written in the same transaction as their audit entry.
- **Rate limits**: maintenance requests 10 per hour and comments 30 per 10 minutes per person.
- **Search**: units, people, requests, announcements, polls.

### Platform

- **Emails**: HTML with the Sakan logo (`<img src="{BETTER_AUTH_URL}/icon/192">`), heading,
  button and a plain-text version; links built from `BETTER_AUTH_URL`; sent with `after()` so
  Vercel doesn't freeze the function before sending. Preview at `/dev/emails`.
- **PWA**: manifest, icons, `sw.js` (registered in production only; caches static assets and the
  offline page, **never** account pages), `/offline`.
- **CSP**: `src/proxy.ts` sends `script-src 'self' 'nonce-…' 'strict-dynamic'` with a fresh nonce
  per page request (`src/lib/csp.ts`); no `'unsafe-inline'` for scripts. The header changes on
  every reload and the console shows no CSP violations.
- **Caching**: `experimental.staleTimes` (dynamic 30 s, static 300 s); skeletons (`loading.tsx`)
  fade in late.
- **Errors**: `app/error.tsx`, `app/global-error.tsx`, `workspaces/[id]/error.tsx` (keeps the
  shell), `app/not-found.tsx`.
- **Motion**: see §10.

## 9. Regression checklist

Tick an item only after seeing it in a browser or after the named test passed. Items marked
**[auto]** are covered by `e2e/regression.spec.ts`.

### Forms and auth

- [ ] Invite member, Add building and Add unit open their dialogs **[auto]**
- [ ] Sign out works from the account menu **[auto]**
- [ ] Record expense is one button that opens a dialog **[auto]**
- [ ] The password is kept after a failed sign-in or a sign-up error **[auto]**
- [ ] Visibility toggle on every password field **[auto: sign-up]**
- [ ] Password rules shown as a live checklist and enforced on the server **[auto]**
- [ ] Inline validation on every form **[auto: sign-up]**
- [ ] An account must be verified by email before the first sign-in **[auto: sign-up screen]**
- [ ] A new avatar shows up (square crop); a broken image falls back to initials
- [ ] Password reset email arrives in production (needs `RESEND_API_KEY` and a verified
      `EMAIL_FROM` domain)

### Layout

- [ ] Full-width tables for units and finance balances **[auto]**
- [ ] Pagination wherever lists grow **[auto: members, finance, units]**
- [ ] Empty states instead of empty tables
- [ ] No sideways scrolling at 390 px **[auto]**; also check 768 and 1024 px
- [ ] Floating buttons never cover table rows, in Arabic and English
- [ ] Light theme by default, with Light / Dark / System **[auto]**

### Platform

- [ ] Email links use the production URL in production
- [ ] HTML email template with logo for every email type
- [ ] PWA installable; offline page; error boundaries; 404 page **[auto: routes + 404]**
- [ ] Pages render once on load, with no client re-render after hydration
      (`e2e/hydration.spec.ts`)

## 10. Motion checks (`src/lib/motion.ts`, `src/components/motion/*`)

- Sidebar, tabs, segmented controls, filter chips and radio cards: the selection slides
  (`layoutId`).
- In-app navigation: header, stats and cards stagger in (not on a hard reload, to avoid flicker).
- Stat totals count up after in-app navigation; bars grow from zero; poll bars move to new values.
- Table rows and announcements animate in and out.
- Dialogs fade and scale in; on mobile they slide up and can be dragged down to close; Escape
  animates out.
- Toasts slide in from the end edge (left in RTL), stack and leave quickly.
- Field errors fade in and the field shakes once.
- Buttons press to 0.97; the spinner crossfades without changing the button width.
- **Reduced motion** (`reducedMotion: 'reduce'` in Playwright, or the OS setting): only fades
  remain.
- The console stays free of errors and hydration warnings while navigating.

## 11. Automated checks

- `e2e/regression.spec.ts` — browser tests for the checklist above. Each persona signs in once per
  run (`e2e/session.ts`) to stay under the sign-in rate limit; pass `{ fresh: true }` for a test
  that signs out.
- `e2e/ledger.spec.ts`, `e2e/polish.spec.ts`, `e2e/demo.spec.ts` — the ledger, finance and the
  public demo.
- `e2e/hydration.spec.ts` — fails if a page renders a second time after hydration.
- `e2e/screens.spec.ts` — every route as each role at several widths, with an overflow report.
- `tests/` — validators, permissions, money, the ledger, rate limits, emails, the seed database
  guard and more, against a real Postgres database.

## 12. Known limitations

- Motion adds about 88 KB gzip; Turbopack doesn't split `domMax` into its own chunk.
- There is no upload progress UI.
- Email images only load when `BETTER_AUTH_URL` is a public URL; in local development, mail
  clients can't reach `localhost`.
