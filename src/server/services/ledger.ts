// The append-only unit ledger: fee plan, monthly charges, payments, balances and statements.
// Never update or delete ledger entries; charges are positive and payments are negative.
import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { calculateMonthlyFee, isValidPeriod, periodRange, type FeePlanInput } from '@/lib/money';

export class LedgerError extends DomainError {}

const DEFAULT_PAYMENT_DESCRIPTION = 'Payment';

type PaymentInput = {
  unitId: string;
  amountPiasters: number;
  description: string;
};

export async function getFeePlan(workspaceId: string) {
  return prisma.feePlan.findUnique({ where: { workspaceId } });
}

export async function updateFeePlan(workspaceId: string, plan: FeePlanInput) {
  assertPositiveAmount(plan.amountPiasters);

  return prisma.feePlan.upsert({
    where: { workspaceId },
    create: { workspaceId, ...plan },
    update: plan,
  });
}

export async function recordPayment(
  workspaceId: string,
  recordedById: string,
  input: PaymentInput,
) {
  assertPositiveAmount(input.amountPiasters);
  await assertUnitInWorkspace(workspaceId, input.unitId);

  return prisma.ledgerEntry.create({
    data: {
      workspaceId,
      unitId: input.unitId,
      type: 'PAYMENT',
      amountPiasters: -input.amountPiasters,
      description: input.description || DEFAULT_PAYMENT_DESCRIPTION,
      createdById: recordedById,
    },
  });
}

export async function generateMonthlyCharges(
  workspaceId: string,
  period: string,
  createdById: string | null,
) {
  if (!isValidPeriod(period)) {
    throw new LedgerError('The period must look like 2026-11.');
  }

  const plan = await getFeePlan(workspaceId);
  if (!plan) {
    throw new LedgerError('Set a fee plan before generating charges.');
  }

  const units = await prisma.unit.findMany({
    where: { workspaceId },
    select: { id: true, areaSqm: true },
  });

  const result = await prisma.ledgerEntry.createMany({
    data: units.map((unit) => ({
      workspaceId,
      unitId: unit.id,
      type: 'CHARGE' as const,
      amountPiasters: calculateMonthlyFee(plan, unit),
      period,
      description: `Monthly fee ${period}`,
      createdById,
    })),
    skipDuplicates: true,
  });

  return { created: result.count, skipped: units.length - result.count };
}

export async function getUnitBalance(workspaceId: string, unitId: string) {
  await assertUnitInWorkspace(workspaceId, unitId);

  const result = await prisma.ledgerEntry.aggregate({
    where: { unitId, workspaceId },
    _sum: { amountPiasters: true },
  });

  return result._sum.amountPiasters ?? 0;
}

export async function listUnitBalances(workspaceId: string) {
  const [units, sums] = await Promise.all([
    prisma.unit.findMany({
      where: { workspaceId },
      orderBy: [{ building: { createdAt: 'asc' } }, { number: 'asc' }],
      select: { id: true, number: true, building: { select: { name: true } } },
    }),
    prisma.ledgerEntry.groupBy({
      by: ['unitId'],
      where: { workspaceId },
      _sum: { amountPiasters: true },
    }),
  ]);

  const balanceByUnit = new Map(sums.map((row) => [row.unitId, row._sum.amountPiasters ?? 0]));
  return units.map((unit) => ({ ...unit, balance: balanceByUnit.get(unit.id) ?? 0 }));
}

export async function getUnitStatement(workspaceId: string, unitId: string) {
  await assertUnitInWorkspace(workspaceId, unitId);

  const entries = await prisma.ledgerEntry.findMany({
    where: { unitId, workspaceId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: {
      createdBy: { select: { id: true, name: true, avatarPathname: true, updatedAt: true } },
      attachments: { select: { id: true, pathname: true } },
      expense: { select: { amountPiasters: true, splitMethod: true } },
    },
  });

  let balance = 0;
  return entries.map((entry) => {
    balance += entry.amountPiasters;
    return { ...entry, balanceAfter: balance };
  });
}

function assertPositiveAmount(amountPiasters: number) {
  if (!Number.isInteger(amountPiasters) || amountPiasters <= 0) {
    throw new LedgerError('The amount must be a positive number of piasters.');
  }
}

async function assertUnitInWorkspace(workspaceId: string, unitId: string) {
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, workspaceId },
    select: { id: true },
  });
  if (!unit) {
    throw new LedgerError('Unit not found.');
  }
}

type ResidentSummary = { userId: string; name: string; type: string; isRepresentative: boolean };

// The resident who speaks for the unit: its representative, else whoever moved in first.
function pickRepresentative(residents: ResidentSummary[]) {
  return residents.find((resident) => resident.isRepresentative) ?? residents[0] ?? null;
}

// Every unit with its balance, current residents and last payment, in three queries.
export async function listUnitBalanceDetails(workspaceId: string) {
  const [units, sums, lastPayments] = await Promise.all([
    prisma.unit.findMany({
      where: { workspaceId },
      orderBy: [{ building: { createdAt: 'asc' } }, { number: 'asc' }],
      select: {
        id: true,
        number: true,
        floor: true,
        areaSqm: true,
        occupants: true,
        building: { select: { id: true, name: true } },
        residents: {
          where: { endDate: null },
          orderBy: { startDate: 'asc' },
          select: {
            userId: true,
            type: true,
            isRepresentative: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    prisma.ledgerEntry.groupBy({
      by: ['unitId'],
      where: { workspaceId },
      _sum: { amountPiasters: true },
    }),
    prisma.ledgerEntry.groupBy({
      by: ['unitId'],
      where: { workspaceId, type: 'PAYMENT' },
      _max: { createdAt: true },
    }),
  ]);

  const balanceByUnit = new Map(sums.map((row) => [row.unitId, row._sum.amountPiasters ?? 0]));
  const lastPaymentByUnit = new Map(lastPayments.map((row) => [row.unitId, row._max.createdAt]));

  return units.map(({ residents, ...unit }) => {
    const summaries = residents.map((resident) => ({
      userId: resident.userId,
      name: resident.user.name,
      type: resident.type,
      isRepresentative: resident.isRepresentative,
    }));
    return {
      ...unit,
      residents: summaries,
      representative: pickRepresentative(summaries),
      balance: balanceByUnit.get(unit.id) ?? 0,
      lastPaymentAt: lastPaymentByUnit.get(unit.id) ?? null,
    };
  });
}

// Payments are stored negative; the total collected is returned as a positive amount.
export async function getCollectedInPeriod(workspaceId: string, period: string) {
  const { start, end } = periodRange(period);
  const result = await prisma.ledgerEntry.aggregate({
    where: { workspaceId, type: 'PAYMENT', createdAt: { gte: start, lt: end } },
    _sum: { amountPiasters: true },
    _count: true,
  });
  return { collectedPiasters: 0 - (result._sum.amountPiasters ?? 0), payments: result._count };
}

export async function listBalancesForUnits(workspaceId: string, unitIds: string[]) {
  const sums = await prisma.ledgerEntry.groupBy({
    by: ['unitId'],
    where: { workspaceId, unitId: { in: unitIds } },
    _sum: { amountPiasters: true },
  });
  return new Map(sums.map((row) => [row.unitId, row._sum.amountPiasters ?? 0]));
}

export async function listChargedUnitIds(workspaceId: string, period: string) {
  const charges = await prisma.ledgerEntry.findMany({
    where: { workspaceId, type: 'CHARGE', period },
    select: { unitId: true },
  });
  return new Set(charges.map((charge) => charge.unitId));
}
