-- AlterTable
ALTER TABLE "campaign" ADD COLUMN "qualityReport" JSONB,
ADD COLUMN "qualityCheckedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "wizard_draft" (
    "userId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wizard_draft_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "wizard_draft" ADD CONSTRAINT "wizard_draft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
