# Contributor notes

Rules for anyone changing this repository, including AI coding assistants. The README covers
setup; this file covers the guardrails.

## Next.js version

This project uses Next.js 16.5, whose APIs and conventions differ from older releases. Before
writing Next.js code, read the matching guide in `node_modules/next/dist/docs/` and follow its
deprecation notices.

## Databases

- The production database is `neondb`. Development machines never connect to it, read from it,
  run scripts or migrations against it, or point an `.env` file at it.
- `sakan_prod` is a retired database. Leave it untouched.
- Development uses `sakan_dev` (`.env`). Tests use `sakan_test` (`.env.test`); the test setup and
  the end-to-end seed refuse any other database. Migrations run only on these two.
- Never run `prisma migrate reset` or `prisma db push`.
- Never print `.env` values. To check which database a file points at, print only the database
  name.
- Never log message content, names, balances or visitor IP addresses.

## Deploying

- Pushing and deploying happen only on request.
- `pnpm vercel-build` applies migrations only on production deployments (`VERCEL_ENV=production`);
  preview deployments never migrate. A migration must stay safe while the code that is already
  live runs against it: add columns and indexes, never rename or drop them.

## Ledger

- Ledger entries are append-only: a database trigger refuses `UPDATE` and `DELETE`. A mistake is
  corrected with a new, opposite entry that points at it (`reversesId`). Seeds and tests insert
  entries with their dates in place; `TRUNCATE` still empties test databases.

## Testing

`docs/claude-testing-guide.md` explains how to run the app against test data and what to check.
