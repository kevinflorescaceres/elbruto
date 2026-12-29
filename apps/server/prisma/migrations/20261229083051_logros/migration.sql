-- CreateTable
CREATE TABLE "ProgresoLogro" (
    "keeperId" TEXT NOT NULL,
    "logro" TEXT NOT NULL,
    "progreso" INTEGER NOT NULL,

    CONSTRAINT "ProgresoLogro_pkey" PRIMARY KEY ("keeperId","logro")
);

-- CreateTable
CREATE TABLE "LogroGanado" (
    "keeperId" TEXT NOT NULL,
    "logro" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL,
    "dia" TEXT NOT NULL,
    "antesDe" BOOLEAN NOT NULL DEFAULT false,
    "vistoEn" TIMESTAMP(3),

    CONSTRAINT "LogroGanado_pkey" PRIMARY KEY ("keeperId","logro","nivel")
);
