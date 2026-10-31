/*
  Warnings:

  - A unique constraint covering the columns `[unitId,expenseId]` on the table `LedgerEntry` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('ELECTRICITY', 'WATER', 'GAS', 'CLEANING', 'SALARIES', 'ELEVATOR', 'MAINTENANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "SplitMethod" AS ENUM ('EQUAL', 'BY_AREA', 'BY_OCCUPANTS');

-- AlterTable
ALTER TABLE "LedgerEntry" ADD COLUMN     "expenseId" TEXT;

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "amountPiasters" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "spentOn" DATE NOT NULL,
    "splitMethod" "SplitMethod",
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Expense_workspaceId_spentOn_idx" ON "Expense"("workspaceId", "spentOn");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_unitId_expenseId_key" ON "LedgerEntry"("unitId", "expenseId");

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
