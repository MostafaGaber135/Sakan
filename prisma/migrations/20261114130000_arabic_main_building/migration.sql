-- Buildings were created as "Main building" whatever the language. Rename it in Arabic buildings:
-- the building's name is written in Arabic letters, or an admin reads the app in Arabic.
UPDATE "Building" AS b
SET "name" = 'المبنى الرئيسي'
FROM "Workspace" AS w
WHERE b."workspaceId" = w."id"
  AND b."name" = 'Main building'
  AND (
    w."name" ~ '[ء-ي]'
    OR EXISTS (
      SELECT 1
      FROM "Member" AS m
      JOIN "User" AS u ON u."id" = m."userId"
      WHERE m."workspaceId" = w."id" AND m."role" = 'ADMIN' AND u."locale" = 'ar'
    )
  )
  AND NOT EXISTS (
    SELECT 1 FROM "Building" AS other
    WHERE other."workspaceId" = w."id" AND other."name" = 'المبنى الرئيسي'
  );
