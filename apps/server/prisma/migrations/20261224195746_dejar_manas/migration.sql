-- AlterTable
ALTER TABLE "LevelUpChoice" ADD COLUMN     "dejarManas" BOOLEAN NOT NULL DEFAULT false;

-- Motor 9: solo caben 3 manas (4 desde el nivel 25, 5 desde el 50). Quien ya tenia mas las
-- junto sin saberlo: elige cuales se quedan y gana 3 puntos por cada una que deja
-- (`dejarManas` en packages/engine/src/brute.ts). Hasta entonces no pelea, como con una
-- mejora. Si ademas tenia una pendiente, se queda detras. Los bots se vuelven a sembrar.
INSERT INTO "LevelUpChoice" ("id", "bruteId", "level", "options", "dejarManas")
SELECT gen_random_uuid()::text, "id", "level", '[]', true
FROM "Brute"
WHERE NOT "isBot"
  AND cardinality("skills") > CASE WHEN "level" >= 50 THEN 5 WHEN "level" >= 25 THEN 4 ELSE 3 END
ON CONFLICT ("bruteId") DO UPDATE SET "dejarManas" = true;
