-- Lo que cada guardian ya tenia al salir los logros. Los umbrales y las reglas son los del motor
-- (logros.ts) de ese dia; logros.test.ts comprueba que coinciden.

-- Las victorias 1v1 que quedan guardadas, con el dueno de ahora y lo que cuenta cada una.
CREATE TEMPORARY TABLE "VictoriaVieja" AS
SELECT b."keeperId", v.*
FROM (
  SELECT f."id", f."createdAt", f."winnerId",
         f."winnerId" = f."bruteBId" AS "defensa",
         CASE WHEN f."winnerId" = f."bruteAId" THEN f."rachaAntesA" ELSE f."rachaAntesB" END AS "rachaAntes",
         CASE WHEN f."winnerId" = f."bruteAId" THEN f."rachaAntesB" ELSE f."rachaAntesA" END >= 5 AS "aguafiestas",
         CASE WHEN f."winnerId" = f."bruteAId" THEN f."rivalAntesAB" ELSE -f."rivalAntesAB" END <= -3 AS "abuso",
         CASE WHEN f."winnerId" = f."bruteAId" THEN 1 ELSE -1 END
           * ((f."snapshotB"->>'level')::int - (f."snapshotA"->>'level')::int) >= 2 AS "matagigantes",
         NOT jsonb_path_exists(
           f."log",
           '$[*] ? (@.type == "damage" && @.id == $lado && @.amount > 0)',
           jsonb_build_object('lado', CASE WHEN f."winnerId" = f."bruteAId" THEN 'A' ELSE 'B' END)
         ) AS "rasguno"
  FROM "Fight" f
) v JOIN "Brute" b ON b."id" = v."winnerId"
WHERE b."keeperId" IS NOT NULL;

-- Cada vez que se avanzo en un logro de los que suman, numerada: la que hace 5 dice cuando llego a 5.
CREATE TEMPORARY TABLE "AvanceViejo" AS
SELECT "keeperId", "logro", "dia",
       row_number() OVER (PARTITION BY "keeperId", "logro" ORDER BY "cuando") AS n
FROM (
  SELECT v."keeperId", l."logro", v."createdAt"::text AS "cuando",
         to_char(v."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD') AS "dia"
  FROM "VictoriaVieja" v
  CROSS JOIN LATERAL (
    VALUES ('victorias', true), ('defensa', v."defensa"), ('matagigantes', v."matagigantes"),
           ('aguafiestas', v."aguafiestas"), ('abuso', v."abuso"), ('rasguno', v."rasguno")
  ) l ("logro", "cuenta")
  WHERE l."cuenta"
  UNION ALL
  SELECT b."keeperId", l."logro", p."dia", p."dia"
  FROM "Podio" p JOIN "Brute" b ON b."id" = p."bruteId"
  CROSS JOIN LATERAL (VALUES ('podios', true), ('primero', p."puesto" = 1)) l ("logro", "cuenta")
  WHERE b."keeperId" IS NOT NULL AND l."cuenta"
) a;

INSERT INTO "ProgresoLogro" ("keeperId", "logro", "progreso")
SELECT "keeperId", 'racha', max("mejorRacha") FROM "Brute"
  WHERE "keeperId" IS NOT NULL AND "mejorRacha" > 0 GROUP BY "keeperId"
UNION ALL
SELECT "keeperId", 'nivel', max("level") FROM "Brute" WHERE "keeperId" IS NOT NULL GROUP BY "keeperId"
UNION ALL
SELECT "id", 'dias', "mejorDiasSeguidos" FROM "Keeper" WHERE "mejorDiasSeguidos" > 0
UNION ALL
SELECT m."keeperId", 'reclutas', count(*)::int FROM "Brute" r JOIN "Brute" m ON m."id" = r."masterId"
  WHERE m."keeperId" IS NOT NULL AND r."level" >= 5 GROUP BY m."keeperId"
UNION ALL
-- Del record y no de las peleas: al borrar un rival se van las suyas.
SELECT "keeperId", 'victorias', sum("wins")::int FROM "Brute"
  WHERE "keeperId" IS NOT NULL AND "wins" > 0 GROUP BY "keeperId"
UNION ALL
SELECT "keeperId", "logro", count(*)::int FROM "AvanceViejo" WHERE "logro" <> 'victorias'
  GROUP BY "keeperId", "logro";

-- Con su dia, lo que se sabe. Si faltan victorias guardadas, la que hace 50 fue en realidad otra
-- anterior: «antes de» ese dia. Del resto solo se sabe que fue antes de hoy.
WITH umbral ("logro", "nivel", "pide") AS (
  VALUES ('victorias', 1, 10), ('victorias', 2, 50), ('victorias', 3, 100), ('victorias', 4, 250),
         ('victorias', 5, 500), ('victorias', 6, 1000), ('victorias', 7, 2500), ('victorias', 8, 5000),
         ('victorias', 9, 10000), ('racha', 1, 3), ('racha', 2, 5), ('racha', 3, 10),
         ('racha', 4, 15), ('racha', 5, 20), ('racha', 6, 30), ('defensa', 1, 10),
         ('defensa', 2, 50), ('defensa', 3, 100), ('defensa', 4, 250), ('defensa', 5, 500),
         ('defensa', 6, 1000), ('defensa', 7, 2500), ('defensa', 8, 5000), ('matagigantes', 1, 1),
         ('matagigantes', 2, 5), ('matagigantes', 3, 10), ('matagigantes', 4, 25), ('matagigantes', 5, 50),
         ('matagigantes', 6, 100), ('matagigantes', 7, 250), ('matagigantes', 8, 500), ('aguafiestas', 1, 1),
         ('aguafiestas', 2, 5), ('aguafiestas', 3, 10), ('aguafiestas', 4, 25), ('aguafiestas', 5, 50),
         ('aguafiestas', 6, 100), ('aguafiestas', 7, 250), ('abuso', 1, 1), ('rasguno', 1, 1),
         ('podios', 1, 1), ('podios', 2, 3), ('podios', 3, 5), ('podios', 4, 10),
         ('podios', 5, 20), ('podios', 6, 50), ('podios', 7, 100), ('primero', 1, 1),
         ('primero', 2, 3), ('primero', 3, 5), ('primero', 4, 10), ('primero', 5, 25),
         ('primero', 6, 50), ('nivel', 1, 5), ('nivel', 2, 10), ('nivel', 3, 15),
         ('nivel', 4, 20), ('nivel', 5, 25), ('nivel', 6, 30), ('nivel', 7, 40),
         ('nivel', 8, 50), ('dias', 1, 3), ('dias', 2, 7), ('dias', 3, 14),
         ('dias', 4, 30), ('dias', 5, 60), ('dias', 6, 100), ('dias', 7, 200),
         ('dias', 8, 365), ('reclutas', 1, 1), ('reclutas', 2, 3), ('reclutas', 3, 5),
         ('reclutas', 4, 10), ('reclutas', 5, 20)
), racha AS (
  SELECT "keeperId", "rachaAntes" + 1 AS n, min("createdAt") AS cuando
  FROM "VictoriaVieja" WHERE "rachaAntes" >= 0 GROUP BY "keeperId", "rachaAntes"
), guardadas AS (
  SELECT "keeperId", count(*) AS n FROM "VictoriaVieja" GROUP BY "keeperId"
), fechado AS (
  SELECT p."keeperId", p."logro", u."nivel",
         coalesce(
           a."dia",
           to_char(r.cuando AT TIME ZONE 'UTC' AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD')
         ) AS "dia",
         p."logro" = 'victorias' AND g.n IS DISTINCT FROM p."progreso" AS "faltan"
  FROM "ProgresoLogro" p
  JOIN umbral u ON u."logro" = p."logro" AND p."progreso" >= u."pide"
  LEFT JOIN "AvanceViejo" a
    ON a."keeperId" = p."keeperId" AND a."logro" = p."logro" AND a.n = u."pide"
  LEFT JOIN racha r ON p."logro" = 'racha' AND r."keeperId" = p."keeperId" AND r.n = u."pide"
  LEFT JOIN guardadas g ON g."keeperId" = p."keeperId"
)
INSERT INTO "LogroGanado" ("keeperId", "logro", "nivel", "dia", "antesDe")
SELECT "keeperId", "logro", "nivel",
       coalesce("dia", to_char(now() AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD')),
       "dia" IS NULL OR "faltan"
FROM fechado;

DROP TABLE "AvanceViejo";
DROP TABLE "VictoriaVieja";
