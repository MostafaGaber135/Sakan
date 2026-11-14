import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { periodRange, splitAmount } from '@/lib/money';
import { utcMidnight } from '@/lib/dates';
import { splitWeight } from '@/lib/expense-split';
import { withUnitLabels } from '@/lib/unit-label';
import type { ExpenseInput } from '@/lib/validators/ledger';

export class ExpenseError extends DomainError {}

type ServiceExpenseInput = Omit<ExpenseInput, 'amount'> & { amountPiasters: number };
type SplitMethod = NonNullable<ExpenseInput['splitMethod']>;

type SplitExpense = {
  id: string;
  workspaceId: string;
  createdById: string;
  amountPiasters: number;
  description: string;
  splitMethod: SplitMethod;
};

const SPLIT_ORDER = [{ building: { createdAt: 'asc' as const } }, { number: 'asc' as const }];
const SPLIT_FIELDS = {
  id: true,
  number: true,
  areaSqm: true,
  occupants: true,
  building: { select: { name: true } },
} as const;

async function listUnitsToSplit(transaction: Prisma.TransactionClient, workspaceId: string) {
  const units = await transaction.unit.findMany({
    where: { workspaceId },
    orderBy: [{ building: { createdAt: 'asc' } }, { number: 'asc' }],
    select: { id: true, areaSqm: true, occupants: true },
  });
  if (units.length === 0) {
    throw new ExpenseError('Add units before splitting a bill.');
  }
  return units;
}

async function chargeExpenseShares(transaction: Prisma.TransactionClient, expense: SplitExpense) {
  const units = await listUnitsToSplit(transaction, expense.workspaceId);
  const weights = units.map((unit) => splitWeight(expense.splitMethod, unit));
  if (weights.every((weight) => weight === 0)) {
    throw new ExpenseError('No unit has anything to split this bill by.');
  }

  const shares = splitAmount(expense.amountPiasters, weights);

  await transaction.ledgerEntry.createMany({
    data: units
      .map((unit, index) => ({ unit, share: shares[index] }))
      .filter(({ share }) => share > 0)
      .map(({ unit, share }) => ({
        workspaceId: expense.workspaceId,
        unitId: unit.id,
        type: 'CHARGE' as const,
        amountPiasters: share,
        expenseId: expense.id,
        description: `Share of: ${expense.description}`,
        createdById: expense.createdById,
      })),
  });
}

async function createExpenseWithShares(
  transaction: Prisma.TransactionClient,
  workspaceId: string,
  createdById: string,
  input: ServiceExpenseInput,
) {
  const expense = await transaction.expense.create({
    data: {
      workspaceId,
      category: input.category,
      amountPiasters: input.amountPiasters,
      description: input.description,
      spentOn: utcMidnight(input.spentOn),
      splitMethod: input.splitMethod,
      createdById,
    },
  });

  if (input.splitMethod) {
    await chargeExpenseShares(transaction, {
      id: expense.id,
      workspaceId,
      createdById,
      amountPiasters: input.amountPiasters,
      description: input.description,
      splitMethod: input.splitMethod,
    });
  }

  return expense;
}

/** Pass `transaction` to join the caller's transaction; otherwise it opens its own. */
export async function recordExpense(
  workspaceId: string,
  createdById: string,
  input: ServiceExpenseInput,
  transaction?: Prisma.TransactionClient,
) {
  if (!Number.isInteger(input.amountPiasters) || input.amountPiasters <= 0) {
    throw new ExpenseError('The amount must be a positive number of piasters.');
  }

  if (transaction) {
    return createExpenseWithShares(transaction, workspaceId, createdById, input);
  }
  return prisma.$transaction((opened) =>
    createExpenseWithShares(opened, workspaceId, createdById, input),
  );
}

/** Each unit's share gets an opposite entry, so statements keep both and balances drop back. */
async function reverseExpenseShares(
  transaction: Prisma.TransactionClient,
  expenseId: string,
  voidedById: string,
  reason: string,
) {
  const shares = await transaction.ledgerEntry.findMany({
    where: { expenseId, reversal: { is: null } },
    select: { id: true, workspaceId: true, unitId: true, amountPiasters: true },
  });
  await transaction.ledgerEntry.createMany({
    data: shares.map((share) => ({
      workspaceId: share.workspaceId,
      unitId: share.unitId,
      type: 'CHARGE' as const,
      amountPiasters: -share.amountPiasters,
      description: reason,
      reversesId: share.id,
      createdById: voidedById,
    })),
  });
}

async function markExpenseVoided(
  transaction: Prisma.TransactionClient,
  workspaceId: string,
  voidedById: string,
  input: { expenseId: string; reason: string },
) {
  // Claiming the row first stops two people from cancelling the same expense twice.
  const claimed = await transaction.expense.updateMany({
    where: { id: input.expenseId, workspaceId, voidedAt: null },
    data: { voidedAt: new Date(), voidReason: input.reason },
  });
  if (claimed.count === 0) {
    throw new ExpenseError('Expense not found or already cancelled.');
  }
  await reverseExpenseShares(transaction, input.expenseId, voidedById, input.reason);
  return transaction.expense.findUniqueOrThrow({ where: { id: input.expenseId } });
}

/** Pass `transaction` to join the caller's transaction; otherwise it opens its own. */
export async function voidExpense(
  workspaceId: string,
  voidedById: string,
  input: { expenseId: string; reason: string },
  transaction?: Prisma.TransactionClient,
) {
  if (transaction) {
    return markExpenseVoided(transaction, workspaceId, voidedById, input);
  }
  return prisma.$transaction((opened) => markExpenseVoided(opened, workspaceId, voidedById, input));
}

/** Cancelled expenses stay on the list, marked, but do not count toward any total. */
export async function listExpenses(workspaceId: string, period: string) {
  const { start, end } = periodRange(period);

  return prisma.expense.findMany({
    where: { workspaceId, spentOn: { gte: start, lt: end } },
    orderBy: [{ spentOn: 'asc' }, { createdAt: 'asc' }],
    include: { createdBy: { select: { name: true } } },
  });
}

export async function getExpenseSummary(workspaceId: string, period: string) {
  const { start, end } = periodRange(period);

  const rows = await prisma.expense.groupBy({
    by: ['category'],
    where: { workspaceId, voidedAt: null, spentOn: { gte: start, lt: end } },
    _sum: { amountPiasters: true },
    orderBy: { _sum: { amountPiasters: 'desc' } },
  });

  const byCategory = rows.map((row) => ({
    category: row.category,
    totalPiasters: row._sum.amountPiasters ?? 0,
  }));
  const totalPiasters = byCategory.reduce((sum, row) => sum + row.totalPiasters, 0);

  return { byCategory, totalPiasters };
}

export async function getFundBalance(workspaceId: string) {
  const [payments, expenses] = await Promise.all([
    prisma.ledgerEntry.aggregate({
      where: { workspaceId, type: 'PAYMENT' },
      _sum: { amountPiasters: true },
    }),
    prisma.expense.aggregate({
      where: { workspaceId, voidedAt: null },
      _sum: { amountPiasters: true },
    }),
  ]);

  const collectedPiasters = 0 - (payments._sum.amountPiasters ?? 0);
  const spentPiasters = expenses._sum.amountPiasters ?? 0;
  return { collectedPiasters, spentPiasters, balancePiasters: collectedPiasters - spentPiasters };
}

export async function listSplitUnits(workspaceId: string) {
  const units = await prisma.unit.findMany({
    where: { workspaceId },
    orderBy: SPLIT_ORDER,
    select: SPLIT_FIELDS,
  });
  return withUnitLabels(units);
}
