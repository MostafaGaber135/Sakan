-- Read-only checks for the ledger, to run before and after a migration or deploy.
-- Run in a read-only session, e.g.:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SET default_transaction_read_only = on" -f scripts/ledger-check.sql
-- Nothing here writes. Compare the output before and after: counts and totals must match.

BEGIN READ ONLY;

-- 1. How many ledger entries there are.
SELECT count(*) AS ledger_entries FROM "LedgerEntry";

-- 2. Total balance and entry count per workspace (owed minus credit, in piasters).
SELECT "workspaceId", count(*) AS entries, sum("amountPiasters") AS total_balance_piasters
FROM "LedgerEntry"
GROUP BY "workspaceId"
ORDER BY "workspaceId";

-- 3. The append-only trigger: 1 after the migration, 0 before it.
SELECT count(*) AS append_only_trigger
FROM pg_trigger
WHERE tgname = 'LedgerEntry_append_only' AND NOT tgisinternal;

-- 4. The migrations applied, newest first.
SELECT migration_name, finished_at
FROM "_prisma_migrations"
ORDER BY finished_at DESC NULLS FIRST
LIMIT 5;

-- 5. After the migration only (the columns do not exist before it; skip this query then):
--    rows written before the migration keep version 0 and have no key.
SELECT count(*) FILTER (WHERE "chargeVersion" <> 0) AS rows_with_a_version,
       count(*) FILTER (WHERE "idempotencyKey" IS NOT NULL) AS rows_with_a_key
FROM "LedgerEntry";

COMMIT;
