-- AlterTable
ALTER TABLE "LoginLink" ADD COLUMN     "email" TEXT,
ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "purpose" TEXT NOT NULL DEFAULT 'login';

-- CreateIndex
CREATE INDEX "LoginLink_email_idx" ON "LoginLink"("email");

