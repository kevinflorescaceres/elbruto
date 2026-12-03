-- CreateTable
CREATE TABLE "TeamFight" (
    "id" TEXT NOT NULL,
    "challengerKeeperId" TEXT NOT NULL,
    "rivalKeeperId" TEXT,
    "winner" TEXT NOT NULL,
    "seed" INTEGER NOT NULL,
    "engineVersion" INTEGER NOT NULL,
    "log" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamFight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamFightMember" (
    "id" TEXT NOT NULL,
    "teamFightId" TEXT NOT NULL,
    "bruteId" TEXT,
    "side" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,

    CONSTRAINT "TeamFightMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeamFight_challengerKeeperId_createdAt_idx" ON "TeamFight"("challengerKeeperId", "createdAt");

-- CreateIndex
CREATE INDEX "TeamFight_rivalKeeperId_createdAt_idx" ON "TeamFight"("rivalKeeperId", "createdAt");

-- CreateIndex
CREATE INDEX "TeamFightMember_bruteId_idx" ON "TeamFightMember"("bruteId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamFightMember_teamFightId_side_slot_key" ON "TeamFightMember"("teamFightId", "side", "slot");

-- AddForeignKey
ALTER TABLE "TeamFight" ADD CONSTRAINT "TeamFight_challengerKeeperId_fkey" FOREIGN KEY ("challengerKeeperId") REFERENCES "Keeper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamFight" ADD CONSTRAINT "TeamFight_rivalKeeperId_fkey" FOREIGN KEY ("rivalKeeperId") REFERENCES "Keeper"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamFightMember" ADD CONSTRAINT "TeamFightMember_teamFightId_fkey" FOREIGN KEY ("teamFightId") REFERENCES "TeamFight"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamFightMember" ADD CONSTRAINT "TeamFightMember_bruteId_fkey" FOREIGN KEY ("bruteId") REFERENCES "Brute"("id") ON DELETE SET NULL ON UPDATE CASCADE;

