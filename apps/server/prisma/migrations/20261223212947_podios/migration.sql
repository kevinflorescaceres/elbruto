-- CreateTable
CREATE TABLE "Podio" (
    "dia" TEXT NOT NULL,
    "tramo" TEXT NOT NULL,
    "puesto" INTEGER NOT NULL,
    "bruteId" TEXT NOT NULL,

    CONSTRAINT "Podio_pkey" PRIMARY KEY ("dia","tramo","puesto")
);

-- CreateTable
CREATE TABLE "DiaCerrado" (
    "dia" TEXT NOT NULL,
    "cerradoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiaCerrado_pkey" PRIMARY KEY ("dia")
);

-- CreateIndex
CREATE INDEX "Podio_bruteId_idx" ON "Podio"("bruteId");

-- AddForeignKey
ALTER TABLE "Podio" ADD CONSTRAINT "Podio_bruteId_fkey" FOREIGN KEY ("bruteId") REFERENCES "Brute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

