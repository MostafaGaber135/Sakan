# Sakan — testing guide for Claude

This guide is for an AI agent (or a person) who has to verify Sakan end to end without prior context.
It covers what the product does, how to run it against safe test data, what every role can do,
and a regression checklist of every fix the owner asked for. Work through it top to bottom.
Report only what you actually ran and saw.

## 1. Ground rules

- **This is not the Next.js you know.** Next `16.4.3` (Turbopack) has breaking changes. Read the
  matching page in `node_modules/next/dist/docs/` before writing code (see `AGENTS.md`).
- **Never test against the real database.** `.env` points at the owner's Neon database with real
  people in it. Every server you start for testing must use `.env.test` (see §3).
- Never commit, push, delete data or send emails unless the owner asks.
- The machine is low on **disk** (`.next/dev` can grow past 1 GB) and **memory** (a `next build`
  can fail with "not enough memory" — just run it again). Check free space before building.
- Commit messages: Conventional Commits, no `Co-Authored-By` / "Generated with" lines.

## 2. Stack

| Area       | What                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------- |
| Framework  | Next.js 16.4.3 App Router, React 19.3, React Compiler, Turbopack                                   |
| Data       | Prisma 7.10 (`@prisma/adapter-pg`), Postgres on Neon; client generated into `src/generated/prisma` |
| Auth       | better-auth 1.7.14, email + password, `nextCookies()` plugin; own UI in `src/app/(auth)`           |
| Email      | Resend (`src/server/email.ts`); HTML templates in `src/lib/email-layout.ts` + `src/lib/emails.ts`  |
| Files      | Vercel Blob, private (`src/server/storage.ts`), served through auth-checked routes                 |
| Styling    | Tailwind CSS v4 (`src/app/globals.css`: `@theme`, `@utility`, `@custom-variant`)                   |
| Motion     | `motion@14.9` via `LazyMotion` + `m` (see `docs/motion-notes.md`)                                  |
| Validation | zod 4 schemas in `src/lib/validators/*`, shared by server actions and `useFormValidation`          |
| Tests      | Vitest 5 (unit + service tests on the test DB), Playwright (`e2e/`)                                |
| Hosting    | Vercel — production URL `https://sakan-chi.vercel.app`; crons in `vercel.json`                     |

Layering: pages (Server Components) → server actions in `src/server/actions` → services in
`src/server/services` → Prisma. Pure logic lives in `src/lib` and is unit-tested in `tests/lib`.

## 3. Commands

```sh
pnpm lint          # eslint (one known warning in .trunk/configs/svgo.config.mjs — not ours)
pnpm typecheck     # next typegen && tsc --noEmit
pnpm test          # vitest: tests/lib (pure) + tests/services (hits .env.test DB, WIPES it)
pnpm build         # production build
```

Test data and a test server (always `.env.test`):

```sh
# 1. Seed (TRUNCATEs every table of the TEST database, then inserts the fixtures, resets rate limits)
pnpm exec vitest run --config e2e/vitest.seed.config.mts

# 2. Production server on the test DB (build first with `pnpm build`)
pnpm exec dotenv run -f .env.test --override -- env BETTER_AUTH_URL=http://localhost:3217 RESEND_API_KEY= EMAIL_LOG_BODIES=true CRON_SECRET=e2e-only ANTHROPIC_API_KEY=e2e-unused pnpm exec next start -p 3217

# 3. Browser checks
E2E_BASE_URL=http://localhost:3217 pnpm exec playwright test --config e2e/playwright.config.ts regression
E2E_BASE_URL=http://localhost:3217 E2E_WIDTHS=390,1280 pnpm exec playwright test --config e2e/playwright.config.ts screens
```

Gotchas that cost time:

- `pnpm test` wipes the test DB. **Reseed before any browser run**, otherwise demo sign-ins fail
  with "Email or password is incorrect".
- Sign-in is rate limited (10 per 10 minutes per IP). Reseeding clears the buckets.
- Rebuilding while `next start` runs breaks that server (missing chunks → 500 + MIME errors).
  Stop it, then start it again after the build.
- Background servers survive "task stopped". Before starting one, check the port
  (`netstat -ano | grep :3217`) and only kill a process whose command line is this repo's Next.
- With `RESEND_API_KEY` empty, emails are printed to the server log instead of sent. Activation
  and reset links can be copied from there. A production build prints the body (with its links)
  only when `EMAIL_LOG_BODIES=true`, which the test server command sets — never set it on Vercel.
- `screens.spec.ts` writes into `docs/screenshots/`. Run it from another directory, or delete the
  output afterwards.

## 4. Environment variables

| Name                    | Purpose                                             | Production value                                                                                                       |
| ----------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | Postgres connection                                 | production Neon URL                                                                                                    |
| `BETTER_AUTH_SECRET`    | signs sessions and tokens                           | 32 random bytes, base64                                                                                                |
| `BETTER_AUTH_URL`       | base of every link in emails, auth `baseURL`        | `https://sakan-chi.vercel.app` (falls back to it when unset, see `src/lib/app-url.ts`)                                 |
| `RESEND_API_KEY`        | sends email; empty → log only (warns in production) | Resend key                                                                                                             |
| `EMAIL_FROM`            | sender                                              | an address on a **verified Resend domain**. `onboarding@resend.dev` only delivers to the Resend account owner's inbox. |
| `BLOB_READ_WRITE_TOKEN` | avatars, receipts, maintenance photos               | added by Vercel when the Blob store is linked                                                                          |
| `CRON_SECRET`           | protects `/api/cron/*` (`Authorization: Bearer …`)  | random secret                                                                                                          |

## 5. Test data (`e2e/seed.test.ts`)

All seeded users have the password `password123` and a confirmed email.
It doesn't meet the new password rules, which is fine: the rules apply only to new passwords.

| Person | Email | Role in Nile Tower | Unit |
| ------ | ----- | ------------------ | ---- |

<!-- trunk-ignore(markdownlint/MD060) -->

| Mostafa Gaber | `mostafa.gaber@gmail.com` | ADMIN | A-301 owner, **representative** |
| Mariam Adel | `mariam.adel@gmail.com` | TREASURER | B-201 owner, representative |
| Ahmed Samir | `ahmed.samir@gmail.com` | STAFF | — |
| Hassan Fathy | `hassan.fathy.nt@gmail.com` | STAFF | — |
| Laila Gaber | `laila.gaber@gmail.com` | RESIDENT | A-301 owner, **not** representative — cannot vote |
| Karim Mansour | `karim.mansour@yahoo.com` | RESIDENT | A-101 owner, representative |
| Nour El-Sayed | `nour.elsayed@gmail.com` | RESIDENT | A-101 tenant |
| + 9 more residents | see seed file | RESIDENT | A-102 … B-302 |

- Workspaces: **Nile Tower, Zamalek** (2 buildings, 12 units, fee plan 12.50 EGP/m², charges
  2026-06…2026-11, payments, expenses, 3 pinned announcements, maintenance requests with
  comments, two open polls and one closed). **Block 14, Madinaty**: Mostafa is only a RESIDENT
  there, which makes it handy for permission checks.
- Invitations: `/invitations/seed-token-1` (valid, `youssef.hany@gmail.com`) and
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

Verify both sides for every role: the UI hides what the role can't do, **and** the server action
refuses it (call the URL or action directly — a hidden button is not authorization).

## 7. Routes

Public: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/invitations/[token]`,
`/offline`, `/manifest.webmanifest`, `/icon/{32,192,512}`, `/apple-icon`, `/sw.js`.
Dev only (404 in production): `/dev/emails`, `/dev/emails/[name]` — preview every email template.

Signed in: `/` (workspaces), `/profile`, `/notifications`, and under `/workspaces/[id]`: dashboard, `members`,
`units`, `units/[unitId]/statement`, `finance` (+ `balances.csv`), `expenses`, `maintenance`,
`maintenance/[requestId]`, `announcements`, `polls`, `polls/[pollId]`, `audit` (+ `activity.csv`),
`search`, `attachments/[id]`. API: `/api/auth/*`, `/api/cron/monthly-charges`,
`/api/cron/payment-reminders`, `/api/users/[id]/avatar`.

Dialogs open through the URL (`?dialog=…`, keys in `src/lib/dialogs.ts`): `invite`,
`add-building`, `add-unit`, `edit-unit`, `report`, `assign`, `edit-announcement`, `new-poll`,
`create-workspace`, `record-expense`.

## 8. Feature walkthrough (what to test, what should happen)

### Accounts

1. **Sign up** (`/sign-up`): every field is validated inline on blur and on submit (name ≥ 2,
   valid email, password rules, confirm matches). The password field has an eye toggle and a live
   checklist (8+ chars, upper + lower case, a number; a symbol is recommended). On success you see
   **"Check your inbox"**, no session is created, and `/` redirects to sign-in.
2. **Activation**: open the `verify-email` link from the log/inbox → signed in automatically and
   sent to the original `next` page. Signing in before activating shows **"Confirm your email
   first"** and sends a fresh link. "Resend link" is rate limited (3/hour/email). An existing email
   gets the same "check your inbox" screen (no account enumeration).
3. **Sign in**: wrong password → inline error, typed password kept. Rate limit after 10 tries.
4. **Forgot / reset password**: generic "check your inbox"; link valid 1 hour; reset form has the
   same rules; afterwards a **"password changed"** email goes out and other sessions are revoked.
5. **Profile** (`/profile`): name (validated), photo (cropped to a centred square before upload,
   initials fallback if the image fails), change email (confirmation email), change password
   (current + rules + confirm, other devices signed out, notification email), devices list,
   delete account (type DELETE + password; blocked while you are the last admin of a workspace).
6. **Sign out** from the account menu → `/sign-in`, session gone.
7. **Notifications** (`/notifications`, bell in the top bar, "Notifications" in the mobile More menu):
   a new maintenance request notifies admins and staff; an assignment notifies the assignee; a
   status change or comment notifies the reporter and the assignee. Never the person who acted.
   Opening one marks it read and goes to the request; "Mark all as read"; notifications from a
   workspace you left are hidden.
8. **Theme**: default **Light**; the account menu offers Light / Dark / System (cookie
   `sakan-theme`).

### Workspace (admin unless noted)

- **Workspaces home**: list with balances and role pill, pagination (5 per page), invitations
  banner, Create workspace dialog (validated).
- **Dashboard**: stat strip (fund, owed, expenses, collected), expenses by category, units that
  owe, pinned announcements, quick links. Cards in a row have equal heights.
- **Members**: table + mobile list, search, role chips, pagination, change role, remove, Invite
  dialog (validated email + role), Pending invitations tab with renew/revoke.
- **Units**: full-width table when no unit is selected, building tabs, pagination, side panel with
  residents, Add building / Add unit / Edit unit dialogs (validated).
- **Finance**: fee plan (Fixed per unit / Per m², equal-width selector), generate monthly charges
  (idempotent per month), unit balances (filters, sort, pagination, CSV export); with no units it
  shows an empty state that links to Units. Record payment card (beside the table only at ≥1536px,
  below it otherwise).
- **Expenses**: month switcher, stats, one **Record expense** button opening a dialog with live
  split preview (none / equal / by area / by occupants — shares always add up to the bill),
  table with pagination, category card listing only categories with spending.
- **Statement** (`units/[id]/statement`): running balance, ranges, attach receipt, record payment.
- **Maintenance**: filters (status, location, priority, assignee), pagination, report dialog,
  detail page with timeline, comments, photos, assign, status changes.
- **Announcements**: create (Discard / Post buttons share the card width), pin (max 3), edit,
  delete, emails to members, pagination of earlier ones.
- **Polls**: create, vote as a **representative** (Mostafa for A-301, Karim for A-101), change
  vote until close, results with majority/plurality, closed polls paginated.
- **Activity log**: filters (incl. "Buildings & units"), older entries, CSV. Payments, expenses,`n  fee plans and charges are written in the same transaction as their audit entry. New requests,`n announcements (posted/edited), buildings and units are logged too.`n- **Rate limits**: maintenance requests 10/hour and comments 30/10 min per person.
- **Search**: units, people, requests, announcements, polls.

### Platform

- **Emails**: HTML with the Sakan **logo image** (`<img src="{BETTER_AUTH_URL}/icon/192">`), heading,
  button, plain-text fallback; links built from `BETTER_AUTH_URL`; sent with `after()` so Vercel
  doesn't freeze the function before sending. Preview at `/dev/emails`.
- **PWA**: manifest, icons, `sw.js` (registered in production only; caches static assets + the
  offline page, **never** account pages), `/offline`.
- **CSP**: `src/proxy.ts` sends `script-src 'self' 'nonce-…' 'strict-dynamic'` with a fresh nonce
  per page request (`src/lib/csp.ts`); no `'unsafe-inline'` for scripts. Check: the header changes
  on every reload and the console shows no CSP violations.
- **Caching**: `experimental.staleTimes` (dynamic 30 s, static 300 s); skeletons
  (`loading.tsx`) fade in late.
- **Errors**: `app/error.tsx`, `app/global-error.tsx`, `workspaces/[id]/error.tsx` (keeps the
  shell), `app/not-found.tsx`.
- **Look**: tab icon = Sakan logo, `cursor: pointer` on interactive elements, themed thin
  scrollbars, auth pages split with an illustration panel (desktop only).
- **Motion**: see §10.

## 9. Regression checklist — every fix the owner asked for

Tick each box only after you've seen it in a browser (or the test named next to it passed). The
`regression` spec in `e2e/regression.spec.ts` covers the items marked **[auto]**.

### Bugs

- [ ] Invite member, Add building, Add unit open their dialogs (was: server pages imported client constants → crash) **[auto]**
- [ ] Sign out works from the account menu **[auto]**
- [ ] Record expense: one button, opens the dialog; no inline form under the page **[auto]**
- [ ] Password is not cleared after a failed sign-in or a sign-up error; Confirm password keeps its value **[auto]**
- [ ] Avatar: a new upload shows up (square crop); a broken image falls back to initials
- [ ] Forgot-password email arrives in production (needs `RESEND_API_KEY` + verified `EMAIL_FROM` domain; check Resend → Logs)

### Auth

- [ ] Eye toggle on every password field (sign in/up, reset, profile, delete dialog) **[auto: sign-up]**
- [ ] Password rules shown as a live checklist and enforced on the server **[auto]**
- [ ] Confirm password on sign-up, reset and change password **[auto: sign-up]**
- [ ] Inline validation on every form (auth, profile, invite, units, workspace, expense) **[auto: sign-up]**
- [ ] Account must be activated by email before first sign-in **[auto: sign-up screen]**
- [ ] Auth pages: illustration panel on desktop, hidden on mobile **[auto]**

### Layout and UI

- [ ] Units table full width **[auto]**; Finance balances table full width, payment card below it under 1536px
- [ ] Equal-height cards and aligned columns on the dashboard and Finance
- [ ] "How fees are calculated" selector: two equal halves, not stretched
- [ ] Announcement Discard is a visible bordered button; Discard/Post fill the card width
- [ ] Pagination wherever lists grow: workspaces, members, invitations, units, finance, expenses, maintenance, announcements, closed polls **[auto: members/finance/units]**
- [ ] Empty states instead of empty tables (Finance with no units, Expenses month with no bills)
- [ ] Fully responsive — no sideways scrolling at 390px **[auto]**; also look at 768 and 1024
- [ ] Theme defaults to light, with Light / Dark / System choices **[auto]**
- [ ] `cursor: pointer` on buttons, links, menu items, radios/checkboxes; themed scrollbar
- [ ] Browser tab icon is the Sakan logo (not the Next.js "N")

### Platform

- [ ] Email links use `https://sakan-chi.vercel.app` in production
- [ ] HTML email template with logo image, for activation, forgot password, password changed, change email, invitation, reminders, announcements
- [ ] PWA installable; offline page; error boundaries; 404 page **[auto: routes + 404]**
- [ ] Faster navigation (client cache, skeletons)
- [ ] VS Code: Tailwind at-rules not flagged (`.vscode/settings.json` associates CSS with Tailwind)
- [ ] Videos in `docs/motion/*.webm` stay out of git

## 10. Motion checks (`src/lib/motion.ts`, `src/components/motion/*`)

- Sidebar, tabs, segmented controls, filter chips, RadioCards: the selection slides (`layoutId`).
- In-app navigation: header → stats → cards stagger in (not on a hard reload — by design, no flicker).
- Stat totals count up after in-app navigation; bars grow from zero; poll bars move to new values.
- Table rows and announcements animate in/out and move between lists.
- Dialogs fade-scale in; on mobile they slide up and can be dragged down to close; Escape animates out.
- Toasts slide from the end edge (left in RTL), stack, leave quickly.
- Field errors fade in and the field shakes once; alerts that appear after an action fade in.
- Buttons press to 0.97; the spinner crossfades without changing button width.
- Timeline: new status dot pops, connector draws.
- **Reduced motion** (`reducedMotion: 'reduce'` in Playwright, or the OS setting): only fades remain.
- Console must stay free of errors and hydration warnings while navigating.
- Recordings for review: `docs/motion/*.webm` (local only).

## 11. Ready-made checks

- `e2e/regression.spec.ts` — 16 browser tests for the checklist above (last run: 18/18 passing,
  2026-11-11). Each persona signs in once per run (`e2e/session.ts`) to stay under the sign-in
  rate limit; pass `{ fresh: true }` for a test that signs out.
- `e2e/screens.spec.ts` — screenshots of every route at several widths plus an overflow report.
- `tests/lib/*` — validators (password rules, sign-up), pagination, emails (HTML escaping, logo),
  theme default, crop maths, balances, polls, permissions, and more.
- Useful one-off checks (write them as small Playwright scripts outside the repo):
  - console errors/warnings while clicking through every sidebar item;
  - `document.documentElement.scrollWidth > clientWidth` on every page at 390px;
  - `/dev/emails/<name>` renders each template (development server only).

## 12. Known limitations

- `domMax` isn't split into a lazy chunk by Turbopack; Motion adds about 88 KB gzip in total.
- No upload progress UI exists, so there's nothing to animate there.
- Frame rate has not been measured in a real Chrome DevTools session (headless only), and the
  test data has no 50-row table.
- Existing **unactivated** production accounts now have to activate on their next sign-in; they
  get a fresh link automatically.
- Email images (logo) only load when `BETTER_AUTH_URL` is a public URL — in local dev Gmail can't
  reach `localhost`.
