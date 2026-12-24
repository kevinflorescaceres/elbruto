-- Motor 9: cada arma trae un punto de estadistica al elegirla. Se da tambien por las que
-- ya se eligieron, para no castigar a quien las tomo antes. Las clases van escritas aqui
-- (PUNTO_DE_ARMA en packages/engine/src/catalog.ts): una migracion no cambia despues.
UPDATE "Brute" SET
  "speed" = "speed" + (SELECT count(*) FROM unnest("weapons") AS w
    WHERE w IN ('chaira', 'puntilla'))::int,
  "strength" = "strength" + (SELECT count(*) FROM unnest("weapons") AS w
    WHERE w IN ('jifero', 'porra', 'hachuela', 'banqueta', 'tranca'))::int,
  "endurance" = "endurance" + (SELECT count(*) FROM unnest("weapons") AS w
    WHERE w IN ('verduguillo', 'chuzo', 'vara'))::int,
  "agility" = "agility" + (SELECT count(*) FROM unnest("weapons") AS w
    WHERE w IN ('cascote', 'botija', 'garrafa', 'cuchillos'))::int
WHERE cardinality("weapons") > 0;
