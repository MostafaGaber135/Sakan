-- AlterEnum
ALTER TYPE "ChatMessageKind" ADD VALUE 'LOCATION';

-- CreateTable
CREATE TABLE "ChatLocation" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "accuracyMeters" INTEGER,

    CONSTRAINT "ChatLocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatLocation_messageId_key" ON "ChatLocation"("messageId");

-- AddForeignKey
ALTER TABLE "ChatLocation" ADD CONSTRAINT "ChatLocation_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

