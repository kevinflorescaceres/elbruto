-- La cookie de antes de las sesiones ya no abre nada: sin esta columna, una sesion
-- borrada (cambio de clave, salir) no puede volver a crearse desde ella.

-- DropIndex
DROP INDEX "Keeper_tokenHash_key";

-- AlterTable
ALTER TABLE "Keeper" DROP COLUMN "tokenHash";
