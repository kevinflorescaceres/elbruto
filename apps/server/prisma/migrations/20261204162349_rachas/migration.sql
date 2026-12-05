-- AlterTable
ALTER TABLE "Brute" ADD COLUMN     "matagigantes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mejorMatagigantes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mejorRacha" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "racha" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Fight" ADD COLUMN     "matagigantesAntesA" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "matagigantesAntesB" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rachaAntesA" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rachaAntesB" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rivalAntesAB" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "RachaRival" (
    "desdeId" TEXT NOT NULL,
    "contraId" TEXT NOT NULL,
    "racha" INTEGER NOT NULL,

    CONSTRAINT "RachaRival_pkey" PRIMARY KEY ("desdeId","contraId")
);

-- CreateIndex
CREATE INDEX "RachaRival_desdeId_racha_idx" ON "RachaRival"("desdeId", "racha");

-- AddForeignKey
ALTER TABLE "RachaRival" ADD CONSTRAINT "RachaRival_desdeId_fkey" FOREIGN KEY ("desdeId") REFERENCES "Brute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RachaRival" ADD CONSTRAINT "RachaRival_contraId_fkey" FOREIGN KEY ("contraId") REFERENCES "Brute"("id") ON DELETE CASCADE ON UPDATE CASCADE;
