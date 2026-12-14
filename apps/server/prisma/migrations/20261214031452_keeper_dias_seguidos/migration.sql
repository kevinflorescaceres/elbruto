-- AlterTable
ALTER TABLE "Keeper" ADD COLUMN     "diasSeguidos" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mejorDiasSeguidos" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ultimoDiaJugado" TEXT;
