-- CreateEnum
CREATE TYPE "BruteStatus" AS ENUM ('ACTIVE', 'DISABLED', 'BANNED');

-- CreateEnum
CREATE TYPE "StatusInitiator" AS ENUM ('USER', 'ADMIN');

-- AlterTable
ALTER TABLE "Brute" ADD COLUMN     "status" "BruteStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "BruteStatusHistory" (
    "id" TEXT NOT NULL,
    "bruteId" TEXT NOT NULL,
    "status" "BruteStatus" NOT NULL,
    "initiator" "StatusInitiator" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BruteStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BruteStatusHistory_bruteId_createdAt_idx" ON "BruteStatusHistory"("bruteId", "createdAt");

-- CreateIndex
CREATE INDEX "Brute_status_idx" ON "Brute"("status");

-- AddForeignKey
ALTER TABLE "BruteStatusHistory" ADD CONSTRAINT "BruteStatusHistory_bruteId_fkey" FOREIGN KEY ("bruteId") REFERENCES "Brute"("id") ON DELETE CASCADE ON UPDATE CASCADE;
