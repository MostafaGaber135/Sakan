// The append-only unit ledger: fee plan, monthly charges, payments, balances and statements.
// Never update or delete ledger entries; charges are positive and payments are negative.
import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { calculateMonthlyFee, isValidPeriod, type FeePlanInput } from '@/lib/money';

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
      createdBy: { select: { name: true } },
      attachments: { select: { id: true } },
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
