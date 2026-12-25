-- AlterTable
ALTER TABLE "Brute" ADD COLUMN     "puntosPorRepartir" INTEGER NOT NULL DEFAULT 0;

-- Motor 9: donde van los puntos de cada arma lo elige su dueno. `punto_por_arma` y
-- `armas_entregadas` los repartieron segun la clase del arma: aqui se deshace y quedan para
-- que los reparta el (`puntosPorRepartir`). Las cuentas son las suyas: 1 punto las dos primeras
-- armas y 2 desde la tercera, por orden. A los bots se los reparte el seed.
WITH dado AS (
  SELECT b."id", a.sube, sum(CASE WHEN w.puesto > 2 THEN 2 ELSE 1 END)::int AS puntos
  FROM "Brute" b
  CROSS JOIN LATERAL unnest(b."weapons") WITH ORDINALITY AS w(arma, puesto)
  JOIN (VALUES
    ('chaira', 'speed'), ('puntilla', 'speed'),
    ('jifero', 'strength'), ('porra', 'strength'), ('hachuela', 'strength'),
    ('banqueta', 'strength'), ('tranca', 'strength'),
    ('verduguillo', 'endurance'), ('chuzo', 'endurance'), ('vara', 'endurance'),
    ('cascote', 'agility'), ('botija', 'agility'), ('garrafa', 'agility'), ('cuchillos', 'agility')
  ) AS a(arma, sube) ON a.arma = w.arma
  WHERE NOT b."isBot"
  GROUP BY b."id", a.sube
), total AS (
  SELECT "id",
    coalesce(sum(puntos) FILTER (WHERE sube = 'endurance'), 0)::int AS endurance,
    coalesce(sum(puntos) FILTER (WHERE sube = 'strength'), 0)::int AS strength,
    coalesce(sum(puntos) FILTER (WHERE sube = 'agility'), 0)::int AS agility,
    coalesce(sum(puntos) FILTER (WHERE sube = 'speed'), 0)::int AS speed,
    sum(puntos)::int AS puntos
  FROM dado GROUP BY "id"
)
UPDATE "Brute" b SET
  "endurance" = b."endurance" - t.endurance,
  "strength" = b."strength" - t.strength,
  "agility" = b."agility" - t.agility,
  "speed" = b."speed" - t.speed,
  "puntosPorRepartir" = t.puntos
FROM total t WHERE t."id" = b."id";
