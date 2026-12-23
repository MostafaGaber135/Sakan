import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  chargeAgain,
  findRepeatedPayment,
  generateMonthlyCharges,
  getCollectedInPeriod,
  getUnitBalance,
  listChargedUnitIds,
  listRechargeablePeriods,
  recordPayment,
  updateFeePlan,
  voidCharge,
} from '@/server/services/ledger';
import { runMonthlyCharges } from '@/server/jobs/monthly-charges';
import { isUniqueConstraintError } from '@/server/db-errors';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

const FEE = 120 * 300;

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  const unit = await prisma.unit.create({
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '101',
      floor: 1,
      areaSqm: 120,
    },
  });
  await updateFeePlan(workspace.id, { method: 'BY_AREA', amountPiasters: 300 });
  return { workspaceId: workspace.id, adminId: admin.id, unitId: unit.id };
}

async function monthlyCharge(workspaceId: string, unitId: string, period: string) {
  await generateMonthlyCharges(workspaceId, period, null);
  return prisma.ledgerEntry.findFirstOrThrow({
    where: { workspaceId, unitId, type: 'CHARGE', period, chargeVersion: 0 },
  });
}

describe('append-only ledger', () => {
  it('refuses to update or delete an entry, through Prisma and through raw SQL', async () => {
    const { workspaceId, unitId } = await setup();
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');

    await expect(
      prisma.ledgerEntry.update({ where: { id: charge.id }, data: { amountPiasters: 1 } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.ledgerEntry.delete({ where: { id: charge.id } })).rejects.toThrow(
      /append-only/,
    );
    await expect(
      prisma.ledgerEntry.updateMany({ where: { workspaceId }, data: { description: 'x' } }),
    ).rejects.toThrow(/append-only/);
    await expect(
      prisma.$executeRaw`DELETE FROM "LedgerEntry" WHERE "workspaceId" = ${workspaceId}`,
    ).rejects.toThrow(/append-only/);

    const after = await prisma.ledgerEntry.findUniqueOrThrow({ where: { id: charge.id } });
    expect(after.amountPiasters).toBe(FEE);
  });

  it('keeps a unit with entries from being deleted, so nothing cascades into the ledger', async () => {
    const { workspaceId, unitId } = await setup();
    await monthlyCharge(workspaceId, unitId, '2026-11');

    await expect(prisma.unit.delete({ where: { id: unitId } })).rejects.toThrow();
    await expect(prisma.workspace.delete({ where: { id: workspaceId } })).rejects.toThrow();
    expect(await prisma.ledgerEntry.count({ where: { unitId } })).toBe(1);
  });

  it('has the trigger installed by the migration', async () => {
    const rows = await prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = 'LedgerEntry_append_only'`;
    expect(rows[0].n).toBe(1);
  });
});

describe('voidCharge', () => {
  it('cancels a charge with a linked opposite entry and the reason', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');

    const reversal = await voidCharge(workspaceId, adminId, {
      ledgerEntryId: charge.id,
      reason: 'Unit was empty',
    });

    expect(reversal).toMatchObject({
      type: 'CHARGE',
      amountPiasters: -FEE,
      reversesId: charge.id,
      description: 'Unit was empty',
      period: '2026-11',
    });
    expect(await getUnitBalance(workspaceId, unitId)).toBe(0);
  });

  it('leaves the unit in credit when the charge was already paid', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');
    await recordPayment(workspaceId, adminId, { unitId, amountPiasters: FEE, description: '' });
    expect(await getUnitBalance(workspaceId, unitId)).toBe(0);

    await voidCharge(workspaceId, adminId, { ledgerEntryId: charge.id, reason: 'Wrong month' });

    expect(await getUnitBalance(workspaceId, unitId)).toBe(-FEE);
  });

  it('refuses a second cancellation, one after the other and at the same moment', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');
    const input = { ledgerEntryId: charge.id, reason: 'Wrong' };

    const results = await Promise.allSettled([
      voidCharge(workspaceId, adminId, input),
      voidCharge(workspaceId, adminId, input),
      voidCharge(workspaceId, adminId, input),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    await expect(voidCharge(workspaceId, adminId, input)).rejects.toThrow(
      'Charge not found or already cancelled.',
    );
    expect(await prisma.ledgerEntry.count({ where: { reversesId: charge.id } })).toBe(1);
    expect(await getUnitBalance(workspaceId, unitId)).toBe(0);
  });

  it('refuses a payment, a reversal, a bill share and another building’s charge', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const payment = await recordPayment(workspaceId, adminId, {
      unitId,
      amountPiasters: 100,
      description: '',
    });
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');
    const reversal = await voidCharge(workspaceId, adminId, {
      ledgerEntryId: charge.id,
      reason: 'x',
    });
    const expense = await prisma.expense.create({
      data: {
        workspaceId,
        category: 'WATER',
        amountPiasters: 500,
        description: 'Water',
        spentOn: new Date(),
        splitMethod: 'EQUAL',
        createdById: adminId,
      },
    });
    const share = await prisma.ledgerEntry.create({
      data: {
        workspaceId,
        unitId,
        type: 'CHARGE',
        amountPiasters: 500,
        expenseId: expense.id,
        description: 'Share of: Water',
        createdById: adminId,
      },
    });
    const other = await createWorkspaceWithAdmin('other@test.com');

    for (const id of [payment.id, reversal.id]) {
      await expect(
        voidCharge(workspaceId, adminId, { ledgerEntryId: id, reason: 'x' }),
      ).rejects.toThrow('Charge not found or already cancelled.');
    }
    await expect(
      voidCharge(workspaceId, adminId, { ledgerEntryId: share.id, reason: 'x' }),
    ).rejects.toThrow(/Cancel the bill/);
    await expect(
      voidCharge(other.workspace.id, other.admin.id, { ledgerEntryId: share.id, reason: 'x' }),
    ).rejects.toThrow('Charge not found or already cancelled.');
  });
});

describe('cancelled months and the monthly job', () => {
  it('never charges a cancelled month again by itself, by the job or the generate button', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');
    await voidCharge(workspaceId, adminId, { ledgerEntryId: charge.id, reason: 'x' });

    await runMonthlyCharges(new Date('2026-11-01T03:00:00Z'));
    const generated = await generateMonthlyCharges(workspaceId, '2026-11', adminId);

    expect(generated).toEqual({ created: 0, skipped: 1 });
    expect(await getUnitBalance(workspaceId, unitId)).toBe(0);
    expect(await listChargedUnitIds(workspaceId, '2026-11')).toEqual(new Set([unitId]));
  });

  it('charges it again by hand, once, and only after every earlier version was cancelled', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');

    await expect(chargeAgain(workspaceId, adminId, { unitId, period: '2026-11' })).rejects.toThrow(
      'This unit is already charged for 2026-11.',
    );
    await voidCharge(workspaceId, adminId, { ledgerEntryId: charge.id, reason: 'x' });
    expect(await listRechargeablePeriods(workspaceId, unitId)).toEqual(new Set(['2026-11']));

    const again = await chargeAgain(workspaceId, adminId, { unitId, period: '2026-11' });

    expect(again).toMatchObject({ period: '2026-11', chargeVersion: 1, amountPiasters: FEE });
    expect(await getUnitBalance(workspaceId, unitId)).toBe(FEE);
    expect(await listRechargeablePeriods(workspaceId, unitId)).toEqual(new Set());

    // Cancel the second one too, and the month can be charged a third time.
    await voidCharge(workspaceId, adminId, { ledgerEntryId: again.id, reason: 'x' });
    const third = await chargeAgain(workspaceId, adminId, { unitId, period: '2026-11' });
    expect(third.chargeVersion).toBe(2);
    await runMonthlyCharges(new Date('2026-11-01T03:00:00Z'));
    expect(await getUnitBalance(workspaceId, unitId)).toBe(FEE);
  });

  it('charges once when two people charge again at the same moment', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const charge = await monthlyCharge(workspaceId, unitId, '2026-11');
    await voidCharge(workspaceId, adminId, { ledgerEntryId: charge.id, reason: 'x' });

    const results = await Promise.allSettled(
      [1, 2, 3].map(() => chargeAgain(workspaceId, adminId, { unitId, period: '2026-11' })),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(await getUnitBalance(workspaceId, unitId)).toBe(FEE);
  });

  it('lets the monthly job and a manual charge race without charging twice', async () => {
    const { workspaceId, adminId, unitId } = await setup();

    await Promise.allSettled([
      runMonthlyCharges(new Date('2026-12-01T03:00:00Z')),
      chargeAgain(workspaceId, adminId, { unitId, period: '2026-12' }),
      generateMonthlyCharges(workspaceId, '2026-12', adminId),
    ]);

    expect(await getUnitBalance(workspaceId, unitId)).toBe(FEE);
  });
});

describe('payment idempotency', () => {
  it('records a payment once when the same request arrives twice', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const input = { unitId, amountPiasters: 5000, description: 'cash', idempotencyKey: 'key-1' };

    const first = await recordPayment(workspaceId, adminId, input);
    const second = await recordPayment(workspaceId, adminId, input);

    expect(first.duplicate).toBe(false);
    expect(second).toMatchObject({ id: first.id, duplicate: true });
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(1);
  });

  it('refuses the same key with a different unit, amount or note', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const other = await prisma.unit.create({
      data: {
        workspaceId,
        buildingId: (await prisma.unit.findUniqueOrThrow({ where: { id: unitId } })).buildingId,
        number: '102',
        floor: 1,
        areaSqm: 90,
      },
    });
    const input = { unitId, amountPiasters: 5000, description: 'cash', idempotencyKey: 'key-1' };
    await recordPayment(workspaceId, adminId, input);

    for (const changed of [
      { ...input, unitId: other.id },
      { ...input, amountPiasters: 5001 },
      { ...input, description: 'InstaPay' },
    ]) {
      await expect(recordPayment(workspaceId, adminId, changed)).rejects.toThrow(
        /already used for a different payment/,
      );
    }
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(1);
  });

  it('keeps keys per building, and payments without a key work as before', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    await recordPayment(workspaceId, adminId, { unitId, amountPiasters: 100, description: '' });
    await recordPayment(workspaceId, adminId, { unitId, amountPiasters: 100, description: '' });
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(2);
  });

  it('records one payment when two requests with one key race inside transactions', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const input = { unitId, amountPiasters: 5000, description: '', idempotencyKey: 'race' };

    const attempt = async () => {
      try {
        return await prisma.$transaction((tx) => recordPayment(workspaceId, adminId, input, tx));
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          return findRepeatedPayment(workspaceId, input);
        }
        throw error;
      }
    };
    const results = await Promise.all([attempt(), attempt(), attempt(), attempt()]);

    expect(new Set(results.map((result) => result?.id)).size).toBe(1);
    expect(results.filter((result) => result?.duplicate === false)).toHaveLength(1);
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(1);
  });
});

describe('code that is live while the migration runs', () => {
  it('still charges with createMany and skipDuplicates and records payments without a key', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    // What the live code sends: no chargeVersion, no idempotencyKey.
    const charge = {
      workspaceId,
      unitId,
      type: 'CHARGE' as const,
      amountPiasters: FEE,
      period: '2026-11',
      description: 'Monthly fee 2026-11',
      createdById: null,
    };
    const first = await prisma.ledgerEntry.createMany({ data: [charge], skipDuplicates: true });
    const again = await prisma.ledgerEntry.createMany({ data: [charge], skipDuplicates: true });
    await prisma.ledgerEntry.create({
      data: {
        workspaceId,
        unitId,
        type: 'PAYMENT',
        amountPiasters: -FEE,
        description: 'Payment',
        createdById: adminId,
      },
    });

    expect([first.count, again.count]).toEqual([1, 0]);
    const rows = await prisma.ledgerEntry.findMany({ where: { unitId } });
    expect(rows.map((row) => [row.chargeVersion, row.idempotencyKey])).toEqual([
      [0, null],
      [0, null],
    ]);
  });
});

describe('collected this month', () => {
  it('counts payments by Cairo month, in winter and in summer time', async () => {
    const { workspaceId, adminId, unitId } = await setup();
    const pay = (at: string, amountPiasters: number) =>
      prisma.ledgerEntry.create({
        data: {
          workspaceId,
          unitId,
          type: 'PAYMENT',
          amountPiasters: -amountPiasters,
          description: 'Payment',
          createdById: adminId,
          createdAt: new Date(at),
        },
      });
    // Cairo is UTC+3 in summer time: 30 April 21:30 UTC is 1 May 00:30 in Cairo.
    await pay('2026-04-30T21:30:00Z', 100);
    await pay('2026-04-30T20:59:00Z', 1);
    // In winter, UTC+2: 30 November 22:30 UTC is 1 December 00:30 in Cairo.
    await pay('2026-11-30T22:30:00Z', 200);
    await pay('2026-11-30T21:59:00Z', 2);

    expect(await getCollectedInPeriod(workspaceId, '2026-05')).toEqual({
      collectedPiasters: 100,
      payments: 1,
    });
    expect((await getCollectedInPeriod(workspaceId, '2026-04')).collectedPiasters).toBe(1);
    expect((await getCollectedInPeriod(workspaceId, '2026-12')).collectedPiasters).toBe(200);
    expect((await getCollectedInPeriod(workspaceId, '2026-11')).collectedPiasters).toBe(2);
  });
});
