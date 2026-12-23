import 'server-only';
import { prisma, type DbClient } from '@/server/db';
import { isUniqueConstraintError } from '@/server/db-errors';
import { DomainError } from '@/lib/errors';
import { withUnitLabels } from '@/lib/unit-label';
import {
  cairoPeriodRange,
  calculateMonthlyFee,
  isValidPeriod,
  type FeePlanInput,
} from '@/lib/money';

export class LedgerError extends DomainError {}

const DEFAULT_PAYMENT_DESCRIPTION = 'Payment';

type PaymentInput = {
  unitId: string;
  amountPiasters: number;
  description: string;
  /** From the payment form: the same key twice means the same payment, recorded once. */
  idempotencyKey?: string | null;
};

const KEY_REUSED =
  'This payment form was already used for a different payment. Reload the page and try again.';

export async function getFeePlan(workspaceId: string) {
  return prisma.feePlan.findUnique({ where: { workspaceId } });
}

export async function updateFeePlan(
  workspaceId: string,
  plan: FeePlanInput,
  db: DbClient = prisma,
) {
  assertPositiveAmount(plan.amountPiasters);

  return db.feePlan.upsert({
    where: { workspaceId },
    create: { workspaceId, ...plan },
    update: plan,
  });
}

/**
 * Records a payment once per idempotency key. A repeat of the same request (a double click, a
 * retry after a timeout) returns the payment already recorded, marked duplicate, and adds nothing.
 * The same key with a different unit, amount or note is refused, never matched to the old one.
 */
export async function recordPayment(
  workspaceId: string,
  recordedById: string,
  input: PaymentInput,
  db: DbClient = prisma,
) {
  assertPositiveAmount(input.amountPiasters);
  await assertUnitInWorkspace(workspaceId, input.unitId, db);
  const description = input.description || DEFAULT_PAYMENT_DESCRIPTION;
  const key = input.idempotencyKey || null;

  if (key) {
    const earlier = await findPaymentByKey(workspaceId, key, db);
    if (earlier) {
      return { ...matchRepeat(earlier, input, description), duplicate: true };
    }
  }

  const entry = await db.ledgerEntry.create({
    data: {
      workspaceId,
      unitId: input.unitId,
      type: 'PAYMENT',
      amountPiasters: -input.amountPiasters,
      description,
      idempotencyKey: key,
      createdById: recordedById,
    },
  });
  return { ...entry, duplicate: false };
}

async function findPaymentByKey(workspaceId: string, key: string, db: DbClient = prisma) {
  return db.ledgerEntry.findUnique({
    where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key } },
  });
}

function matchRepeat<Entry extends { unitId: string; amountPiasters: number; description: string }>(
  earlier: Entry,
  input: PaymentInput,
  description: string,
) {
  const same =
    earlier.unitId === input.unitId &&
    earlier.amountPiasters === -input.amountPiasters &&
    earlier.description === description;
  if (!same) {
    throw new LedgerError(KEY_REUSED);
  }
  return earlier;
}

/**
 * Two requests with one key can both find nothing and both insert; the unique index lets one
 * through and fails the other's transaction. Call this after such a failure, outside it.
 */
export async function findRepeatedPayment(workspaceId: string, input: PaymentInput) {
  if (!input.idempotencyKey) {
    return null;
  }
  const earlier = await findPaymentByKey(workspaceId, input.idempotencyKey);
  if (!earlier) {
    return null;
  }
  const description = input.description || DEFAULT_PAYMENT_DESCRIPTION;
  return { ...matchRepeat(earlier, input, description), duplicate: true };
}

const LIVE_PAYMENT = { type: 'PAYMENT', reversesId: null, reversal: { is: null } } as const;

/** Uses an opposite entry, so the statement keeps both. */
export async function voidPayment(
  workspaceId: string,
  voidedById: string,
  input: { ledgerEntryId: string; reason: string },
  db: DbClient = prisma,
) {
  const payment = await db.ledgerEntry.findFirst({
    where: { id: input.ledgerEntryId, workspaceId, ...LIVE_PAYMENT },
    select: { id: true, unitId: true, amountPiasters: true },
  });
  if (!payment) {
    throw new LedgerError('Payment not found or already cancelled.');
  }

  try {
    return await db.ledgerEntry.create({
      data: {
        workspaceId,
        unitId: payment.unitId,
        type: 'PAYMENT',
        amountPiasters: -payment.amountPiasters,
        description: input.reason,
        reversesId: payment.id,
        createdById: voidedById,
      },
    });
  } catch (error) {
    // Someone else cancelled it a moment earlier.
    if (isUniqueConstraintError(error)) {
      throw new LedgerError('Payment not found or already cancelled.');
    }
    throw error;
  }
}

const CHARGE_NOT_FOUND = 'Charge not found or already cancelled.';

/**
 * Cancels a wrong charge with an opposite entry linked to it. The month's fee stays on record as
 * charged, so the monthly job never writes it again; chargeAgain can, by hand. Cancelling a charge
 * that was already paid leaves the unit in credit. Shares of a bill are cancelled with the bill.
 */
export async function voidCharge(
  workspaceId: string,
  voidedById: string,
  input: { ledgerEntryId: string; reason: string },
  db: DbClient = prisma,
) {
  const charge = await db.ledgerEntry.findFirst({
    where: {
      id: input.ledgerEntryId,
      workspaceId,
      type: 'CHARGE',
      reversesId: null,
      reversal: { is: null },
    },
    select: { id: true, unitId: true, amountPiasters: true, expenseId: true, period: true },
  });
  if (!charge) {
    throw new LedgerError(CHARGE_NOT_FOUND);
  }
  if (charge.expenseId) {
    throw new LedgerError('This is a share of a bill. Cancel the bill on the Expenses page.');
  }

  try {
    const reversal = await db.ledgerEntry.create({
      data: {
        workspaceId,
        unitId: charge.unitId,
        type: 'CHARGE',
        amountPiasters: -charge.amountPiasters,
        description: input.reason,
        reversesId: charge.id,
        createdById: voidedById,
      },
    });
    return { ...reversal, period: charge.period };
  } catch (error) {
    // Someone else cancelled it a moment earlier.
    if (isUniqueConstraintError(error)) {
      throw new LedgerError(CHARGE_NOT_FOUND);
    }
    throw error;
  }
}

/**
 * Charges one unit's monthly fee for a month again, after every earlier charge for that month was
 * cancelled. Each time is a new version, so two people doing it at once charge it once.
 */
export async function chargeAgain(
  workspaceId: string,
  createdById: string,
  input: { unitId: string; period: string },
  db: DbClient = prisma,
) {
  if (!isValidPeriod(input.period)) {
    throw new LedgerError('The period must look like 2026-11.');
  }
  const [plan, unit] = await Promise.all([
    db.feePlan.findUnique({ where: { workspaceId } }),
    db.unit.findFirst({
      where: { id: input.unitId, workspaceId },
      select: { id: true, areaSqm: true },
    }),
  ]);
  if (!unit) {
    throw new LedgerError('Unit not found.');
  }
  if (!plan) {
    throw new LedgerError('Set a fee plan before generating charges.');
  }

  const earlier = await db.ledgerEntry.findMany({
    where: { unitId: unit.id, type: 'CHARGE', period: input.period, reversesId: null },
    select: { chargeVersion: true, reversal: { select: { id: true } } },
  });
  if (earlier.some((charge) => charge.reversal === null)) {
    throw new LedgerError(`This unit is already charged for ${input.period}.`);
  }
  const chargeVersion = Math.max(-1, ...earlier.map((charge) => charge.chargeVersion)) + 1;

  try {
    return await db.ledgerEntry.create({
      data: {
        workspaceId,
        unitId: unit.id,
        type: 'CHARGE',
        amountPiasters: calculateMonthlyFee(plan, unit),
        period: input.period,
        chargeVersion,
        description: `Monthly fee ${input.period}`,
        createdById,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new LedgerError(`This unit is already charged for ${input.period}.`);
    }
    throw error;
  }
}

/** Monthly fees cancelled with nothing charged in their place: candidates for chargeAgain. */
export async function listRechargeablePeriods(workspaceId: string, unitId: string) {
  const charges = await prisma.ledgerEntry.findMany({
    where: { workspaceId, unitId, type: 'CHARGE', period: { not: null }, reversesId: null },
    select: { period: true, reversal: { select: { id: true } } },
  });
  const live = new Set(charges.filter((c) => c.reversal === null).map((c) => c.period));
  return new Set(
    charges
      .filter((charge) => charge.reversal !== null && !live.has(charge.period))
      .map((charge) => charge.period as string),
  );
}

export async function generateMonthlyCharges(
  workspaceId: string,
  period: string,
  createdById: string | null,
  db: DbClient = prisma,
) {
  if (!isValidPeriod(period)) {
    throw new LedgerError('The period must look like 2026-11.');
  }

  const plan = await db.feePlan.findUnique({ where: { workspaceId } });
  if (!plan) {
    throw new LedgerError('Set a fee plan before generating charges.');
  }

  const units = await db.unit.findMany({
    where: { workspaceId },
    select: { id: true, areaSqm: true },
  });

  const result = await db.ledgerEntry.createMany({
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
      reversal: { select: { id: true } },
      // What a reversal cancels, so its line can name the month or the bill.
      reverses: { select: { period: true, description: true, expenseId: true } },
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

async function assertUnitInWorkspace(workspaceId: string, unitId: string, db: DbClient = prisma) {
  const unit = await db.unit.findFirst({
    where: { id: unitId, workspaceId },
    select: { id: true },
  });
  if (!unit) {
    throw new LedgerError('Unit not found.');
  }
}

type ResidentSummary = { userId: string; name: string; type: string; isRepresentative: boolean };

function pickRepresentative(residents: ResidentSummary[]) {
  return residents.find((resident) => resident.isRepresentative) ?? residents[0] ?? null;
}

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
      where: { workspaceId, ...LIVE_PAYMENT },
      _max: { createdAt: true },
    }),
  ]);

  const balanceByUnit = new Map(sums.map((row) => [row.unitId, row._sum.amountPiasters ?? 0]));
  const lastPaymentByUnit = new Map(lastPayments.map((row) => [row.unitId, row._max.createdAt]));

  return withUnitLabels(units).map(({ residents, ...unit }) => {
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

export async function getCollectedInPeriod(workspaceId: string, period: string) {
  // Payments are timestamps, so the month runs from midnight to midnight in Cairo, in whichever
  // offset (winter or summer time) applies at each end.
  const { start, end } = cairoPeriodRange(period);
  const result = await prisma.ledgerEntry.aggregate({
    where: { workspaceId, ...LIVE_PAYMENT, createdAt: { gte: start, lt: end } },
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

export async function getOwedTotal(workspaceId: string) {
  const sums = await prisma.ledgerEntry.groupBy({
    by: ['unitId'],
    where: { workspaceId },
    _sum: { amountPiasters: true },
  });
  return sums.reduce((total, row) => total + Math.max(row._sum.amountPiasters ?? 0, 0), 0);
}
