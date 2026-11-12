-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ChatMessageKind" ADD VALUE 'IMAGE';
ALTER TYPE "ChatMessageKind" ADD VALUE 'VIDEO';
ALTER TYPE "ChatMessageKind" ADD VALUE 'AUDIO';
ALTER TYPE "ChatMessageKind" ADD VALUE 'FILE';

-- CreateTable
CREATE TABLE "ChatMedia" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "pathname" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "fileName" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "durationMs" INTEGER,

    CONSTRAINT "ChatMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatMedia_messageId_key" ON "ChatMedia"("messageId");

-- CreateIndex
CREATE INDEX "ChatMedia_pathname_idx" ON "ChatMedia"("pathname");

-- AddForeignKey
ALTER TABLE "ChatMedia" ADD CONSTRAINT "ChatMedia_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

