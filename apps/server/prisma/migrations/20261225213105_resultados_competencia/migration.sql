-- AlterTable
ALTER TABLE "Keeper" ADD COLUMN     "competenciaVistaHasta" TEXT;

-- CreateTable
CREATE TABLE "Resultado" (
    "dia" TEXT NOT NULL,
    "bruteId" TEXT NOT NULL,
    "tramo" TEXT NOT NULL,
    "puesto" INTEGER,
    "ganadas" INTEGER NOT NULL,
    "perdidas" INTEGER NOT NULL,

    CONSTRAINT "Resultado_pkey" PRIMARY KEY ("bruteId","dia")
);

-- AddForeignKey
ALTER TABLE "Resultado" ADD CONSTRAINT "Resultado_bruteId_fkey" FOREIGN KEY ("bruteId") REFERENCES "Brute"("id") ON DELETE CASCADE ON UPDATE CASCADE;
