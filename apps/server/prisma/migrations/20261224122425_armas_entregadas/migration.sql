-- AlterTable
ALTER TABLE "LevelUpChoice" ADD COLUMN     "armas" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "recibida" TEXT;

-- Motor 9: un arma a nivel 3 y otra a nivel 5, y dos puntos con cada arma desde la tercera.
-- Quien ya paso esos niveles recibe las suyas aqui, sin elegir. Va despues de
-- `punto_por_arma`, que ya dio un punto por cada una: a las de la tercera en adelante les
-- falta otro. Las reglas estan en `armasQueTocan` (packages/engine/src/brute.ts); aqui van
-- escritas porque una migracion no cambia despues.
DO $$
DECLARE
  b RECORD;
  nueva RECORD;
  nivel INT;
  lleva TEXT[];
  suma JSONB;
  puntos INT;
BEGIN
  CREATE TEMP TABLE arma_motor_9 (id TEXT, clase TEXT, sube TEXT) ON COMMIT DROP;
  INSERT INTO arma_motor_9 VALUES
    ('chaira', 'rapida', 'speed'), ('puntilla', 'rapida', 'speed'),
    ('jifero', 'media', 'strength'), ('porra', 'media', 'strength'),
    ('hachuela', 'media', 'strength'),
    ('verduguillo', 'larga', 'endurance'), ('chuzo', 'larga', 'endurance'),
    ('vara', 'larga', 'endurance'),
    ('banqueta', 'pesada', 'strength'), ('tranca', 'pesada', 'strength'),
    ('cascote', 'arrojadiza', 'agility'), ('botija', 'arrojadiza', 'agility'),
    ('garrafa', 'arrojadiza', 'agility'), ('cuchillos', 'arrojadiza', 'agility');

  FOR b IN
    SELECT br."id", br."slug", br."level", br."weapons", c."options"
    FROM "Brute" br LEFT JOIN "LevelUpChoice" c ON c."bruteId" = br."id"
    WHERE br."level" >= 3 OR cardinality(br."weapons") > 2
  LOOP
    lleva := b."weapons";
    SELECT coalesce(jsonb_object_agg(t.sube, t.n), '{}') INTO suma FROM (
      SELECT a.sube, count(*) AS n
      FROM unnest(b."weapons") WITH ORDINALITY AS w(id, puesto) JOIN arma_motor_9 a ON a.id = w.id
      WHERE w.puesto > 2 GROUP BY a.sube
    ) t;

    FOREACH nivel IN ARRAY ARRAY[3, 5] LOOP
      CONTINUE WHEN b."level" < nivel;
      SELECT a.* INTO nueva FROM arma_motor_9 a
      WHERE a.clase <> 'arrojadiza'
        AND (nivel = 5 OR a.clase <> 'pesada')
        AND a.id <> ALL (lleva)
        -- La que le ofrece su mejora pendiente no: se quedaria con ella dos veces.
        AND NOT coalesce(
          b."options" @> jsonb_build_array(jsonb_build_object('type', 'weapon', 'id', a.id)), false)
      ORDER BY
        EXISTS (SELECT 1 FROM arma_motor_9 s WHERE s.id = ANY (lleva) AND s.clase = a.clase),
        md5(b."slug" || nivel || a.clase),
        md5(b."slug" || nivel || a.id)
      LIMIT 1;
      CONTINUE WHEN NOT FOUND;
      puntos := CASE WHEN cardinality(lleva) >= 2 THEN 2 ELSE 1 END;
      suma := suma || jsonb_build_object(nueva.sube, coalesce((suma ->> nueva.sube)::int, 0) + puntos);
      lleva := lleva || nueva.id;
    END LOOP;

    UPDATE "Brute" SET
      "weapons" = lleva,
      "endurance" = "endurance" + coalesce((suma ->> 'endurance')::int, 0),
      "strength" = "strength" + coalesce((suma ->> 'strength')::int, 0),
      "agility" = "agility" + coalesce((suma ->> 'agility')::int, 0),
      "speed" = "speed" + coalesce((suma ->> 'speed')::int, 0)
    WHERE "id" = b."id";
  END LOOP;
END $$;
