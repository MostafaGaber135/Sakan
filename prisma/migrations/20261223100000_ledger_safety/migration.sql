-- Ledger safety. Every step adds something, so the code that is live while this runs keeps
-- working: it sends no idempotency key (NULL is allowed and never collides) and never sets a
-- charge version (it gets 0, which matches the old one-charge-per-month rule).

-- AlterTable: both columns have a constant default or none, so no row is rewritten.
ALTER TABLE "LedgerEntry" ADD COLUMN "chargeVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "idempotencyKey" TEXT;

-- The old rule was one charge per unit, type and month. The new one adds the version, so a
-- cancelled month can be charged again by hand. Every existing row has version 0, so the new
-- index holds wherever the old one did. Create the new index before dropping the old one.
CREATE UNIQUE INDEX "LedgerEntry_unitId_type_period_chargeVersion_key" ON "LedgerEntry"("unitId", "type", "period", "chargeVersion");
DROP INDEX "LedgerEntry_unitId_type_period_key";

-- One payment per key in a workspace. Rows without a key are not affected.
CREATE UNIQUE INDEX "LedgerEntry_workspaceId_idempotencyKey_key" ON "LedgerEntry"("workspaceId", "idempotencyKey");

-- Append-only ledger: refuse every UPDATE and DELETE, including ones that a foreign key's
-- ON UPDATE CASCADE would make. TRUNCATE (used only to empty test databases) is not a row
-- operation and is not affected.
CREATE OR REPLACE FUNCTION "ledger_entry_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'LedgerEntry is append-only: % refused. Record an opposite entry instead.', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER "LedgerEntry_append_only"
BEFORE UPDATE OR DELETE ON "LedgerEntry"
FOR EACH ROW EXECUTE FUNCTION "ledger_entry_append_only"();
