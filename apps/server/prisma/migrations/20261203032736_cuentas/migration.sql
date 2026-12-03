-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "keeperId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginLink" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "keeperId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- Cada cookie de guardian que ya existe pasa a ser una sesion. Sin esto, todos los
-- jugadores perderian sus peleones al desplegar. El id de la sesion reutiliza el del guardian.
INSERT INTO "Session" ("id", "tokenHash", "keeperId", "createdAt")
SELECT "id", "tokenHash", "id", "createdAt" FROM "Keeper";

-- La columna vieja se queda, opcional, durante un despliegue: el contenedor anterior
-- la sigue leyendo mientras arranca el nuevo, y asi se puede volver atras. Se borra
-- en una migracion posterior, cuando este codigo ya este desplegado.
-- AlterTable
ALTER TABLE "Keeper" ALTER COLUMN "tokenHash" DROP NOT NULL,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "passwordHash" TEXT;

-- CreateIndex
CREATE INDEX "Session_keeperId_idx" ON "Session"("keeperId");

-- CreateIndex
CREATE UNIQUE INDEX "LoginLink_tokenHash_key" ON "LoginLink"("tokenHash");

-- CreateIndex
CREATE INDEX "LoginLink_keeperId_idx" ON "LoginLink"("keeperId");

-- CreateIndex
CREATE UNIQUE INDEX "Keeper_email_key" ON "Keeper"("email");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_keeperId_fkey" FOREIGN KEY ("keeperId") REFERENCES "Keeper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoginLink" ADD CONSTRAINT "LoginLink_keeperId_fkey" FOREIGN KEY ("keeperId") REFERENCES "Keeper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

