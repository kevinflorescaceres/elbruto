-- La pelea contra el rival del dia que no gasto pelea del dia (una al dia).
ALTER TABLE "Fight" ADD COLUMN     "rivalDelDia" BOOLEAN NOT NULL DEFAULT false;
