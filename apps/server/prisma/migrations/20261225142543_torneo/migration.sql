-- CreateTable
CREATE TABLE "TorneoInscripcion" (
    "dia" TEXT NOT NULL,
    "bruteId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TorneoInscripcion_pkey" PRIMARY KEY ("dia","bruteId")
);

-- CreateTable
CREATE TABLE "Torneo" (
    "dia" TEXT NOT NULL,
    "seed" INTEGER NOT NULL,
    "rondas" INTEGER NOT NULL,
    "rondasAvisadas" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Torneo_pkey" PRIMARY KEY ("dia")
);

-- CreateTable
CREATE TABLE "TorneoPelea" (
    "id" TEXT NOT NULL,
    "dia" TEXT NOT NULL,
    "ronda" INTEGER NOT NULL,
    "puesto" INTEGER NOT NULL,
    "esFinal" BOOLEAN NOT NULL DEFAULT false,
    "bruteAId" TEXT,
    "bruteBId" TEXT,
    "snapshotA" JSONB NOT NULL,
    "snapshotB" JSONB,
    "gana" TEXT NOT NULL,
    "seed" INTEGER,
    "engineVersion" INTEGER NOT NULL,
    "log" JSONB,
    "visibleDesde" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TorneoPelea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TorneoInscripcion_bruteId_idx" ON "TorneoInscripcion"("bruteId");

-- CreateIndex
CREATE INDEX "TorneoPelea_esFinal_visibleDesde_idx" ON "TorneoPelea"("esFinal", "visibleDesde");

-- CreateIndex
CREATE INDEX "TorneoPelea_bruteAId_idx" ON "TorneoPelea"("bruteAId");

-- CreateIndex
CREATE INDEX "TorneoPelea_bruteBId_idx" ON "TorneoPelea"("bruteBId");

-- CreateIndex
CREATE UNIQUE INDEX "TorneoPelea_dia_ronda_puesto_key" ON "TorneoPelea"("dia", "ronda", "puesto");

-- AddForeignKey
ALTER TABLE "TorneoInscripcion" ADD CONSTRAINT "TorneoInscripcion_bruteId_fkey" FOREIGN KEY ("bruteId") REFERENCES "Brute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TorneoPelea" ADD CONSTRAINT "TorneoPelea_dia_fkey" FOREIGN KEY ("dia") REFERENCES "Torneo"("dia") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TorneoPelea" ADD CONSTRAINT "TorneoPelea_bruteAId_fkey" FOREIGN KEY ("bruteAId") REFERENCES "Brute"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TorneoPelea" ADD CONSTRAINT "TorneoPelea_bruteBId_fkey" FOREIGN KEY ("bruteBId") REFERENCES "Brute"("id") ON DELETE SET NULL ON UPDATE CASCADE;

