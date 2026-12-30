-- AlterTable
ALTER TABLE "Brute" ADD COLUMN     "defensas" INTEGER NOT NULL DEFAULT 0;

-- Las que ya llevaba cada uno: sus defensas desde la ultima que perdio.
UPDATE "Brute" AS b
SET "defensas" = c.n
FROM (
  SELECT f."bruteBId" AS id, COUNT(*)::int AS n
  FROM "Fight" f
  LEFT JOIN LATERAL (
    SELECT p."createdAt", p."id" FROM "Fight" p
    WHERE p."bruteBId" = f."bruteBId" AND p."winnerId" <> p."bruteBId"
    ORDER BY p."createdAt" DESC, p."id" DESC LIMIT 1
  ) perdida ON true
  WHERE perdida."id" IS NULL OR (f."createdAt", f."id") > (perdida."createdAt", perdida."id")
  GROUP BY f."bruteBId"
) c
WHERE b."id" = c.id;
