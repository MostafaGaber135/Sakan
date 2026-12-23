-- Raise a plain error (SQLSTATE P0001) instead of restrict_violation: Prisma reported that code as
-- "Foreign key constraint violated" and dropped the message. The rule itself is unchanged.
CREATE OR REPLACE FUNCTION "ledger_entry_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'LedgerEntry is append-only: % refused. Record an opposite entry instead.', TG_OP;
END;
$$;
