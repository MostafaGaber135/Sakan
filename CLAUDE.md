@AGENTS.md

# Working on Sakan

## Databases

- `neondb` is the **live site**. Never connect to it, read from it, run scripts or migrations
  against it, or point any `.env` file at it.
- `sakan_prod` is old and unused. Leave it alone.
- Development uses `sakan_dev` (the local `.env`). Tests use `sakan_test` (`.env.test`; the test
  setup refuses any other database). Migrations may run only on these two.
- Never run `prisma migrate reset` or `prisma db push`.
- Never print `.env` values. To check which database a file points at, print only the database
  name.
- Never log message content, names, balances or visitor IP addresses.

## Deploying

- Don't push or deploy unless asked.
- `pnpm vercel-build` applies migrations only on production deployments (`VERCEL_ENV=production`);
  previews never migrate. Migrations must stay safe while the code that is live runs against
  them: add columns and indexes, don't rename or drop.

## Ledger

- Ledger entries are append-only: a database trigger refuses `UPDATE` and `DELETE`. Correct a
  mistake with a new, opposite entry (`reversesId`). Seeds and tests insert entries with their
  dates in place; `TRUNCATE` still empties test databases.
