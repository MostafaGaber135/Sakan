import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  generateMonthlyCharges,
  getFeePlan,
  getOwedTotal,
  getUnitBalance,
  getUnitStatement,
  listUnitBalances,
  recordPayment,
  updateFeePlan,
  voidPayment,
} from '@/server/services/ledger';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function createUnitIn(workspaceId: string, number = '101', areaSqm = 120) {
  const building = await prisma.building.create({
    data: { workspaceId, name: `Block ${number}` },
  });
  return prisma.unit.create({
    data: { workspaceId, buildingId: building.id, number, floor: 1, areaSqm },
  });
}

async function addCharge(
  workspaceId: string,
  unitId: string,
  createdById: string,
  amountPiasters: number,
  period: string,
) {
  return prisma.ledgerEntry.create({
    data: {
      workspaceId,
      unitId,
      type: 'CHARGE',
      amountPiasters,
      period,
      description: `Fee ${period}`,
      createdById,
    },
  });
}

describe('updateFeePlan', () => {
  it('creates the plan and then updates the same one', async () => {
    const { workspace } = await createWorkspaceWithAdmin();

    await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });
    await updateFeePlan(workspace.id, { method: 'BY_AREA', amountPiasters: 300 });

    const plans = await prisma.feePlan.findMany({ where: { workspaceId: workspace.id } });
    expect(plans).toHaveLength(1);
    expect(plans[0].method).toBe('BY_AREA');
    expect(plans[0].amountPiasters).toBe(300);
  });

  it('refuses a zero amount', async () => {
    const { workspace } = await createWorkspaceWithAdmin();

    await expect(
      updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 0 }),
    ).rejects.toThrow('The amount must be a positive number of piasters.');
    expect(await getFeePlan(workspace.id)).toBeNull();
  });
});

describe('recordPayment', () => {
  it('stores the payment as a negative entry with who recorded it', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);

    const entry = await recordPayment(workspace.id, admin.id, {
      unitId: unit.id,
      amountPiasters: 20000,
      description: '',
    });

    expect(entry.type).toBe('PAYMENT');
    expect(entry.amountPiasters).toBe(-20000);
    expect(entry.createdById).toBe(admin.id);
    expect(entry.description).toBe('Payment');
  });

  it.each([0, -500, 10.5])('refuses an amount of %s', async (amountPiasters) => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);

    await expect(
      recordPayment(workspace.id, admin.id, { unitId: unit.id, amountPiasters, description: '' }),
    ).rejects.toThrow('The amount must be a positive number of piasters.');
  });

  it('refuses a unit from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherUnit = await createUnitIn(other.workspace.id);

    await expect(
      recordPayment(mine.workspace.id, mine.admin.id, {
        unitId: otherUnit.id,
        amountPiasters: 1000,
        description: '',
      }),
    ).rejects.toThrow('Unit not found.');
  });
});

describe('generateMonthlyCharges', () => {
  it('charges every unit according to the fee plan', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const small = await createUnitIn(workspace.id, '101', 120);
    const large = await createUnitIn(workspace.id, '102', 200);
    await updateFeePlan(workspace.id, { method: 'BY_AREA', amountPiasters: 300 });

    const result = await generateMonthlyCharges(workspace.id, '2026-11', admin.id);

    expect(result).toEqual({ created: 2, skipped: 0 });
    expect(await getUnitBalance(workspace.id, small.id)).toBe(36000);
    expect(await getUnitBalance(workspace.id, large.id)).toBe(60000);
  });

  it('does nothing the second time for the same period', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);
    await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });
    await generateMonthlyCharges(workspace.id, '2026-11', admin.id);

    const second = await generateMonthlyCharges(workspace.id, '2026-11', admin.id);

    expect(second).toEqual({ created: 0, skipped: 1 });
    expect(await getUnitBalance(workspace.id, unit.id)).toBe(35000);
  });

  it('creates one charge per unit when run twice at the same time', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);
    await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });

    await Promise.all([
      generateMonthlyCharges(workspace.id, '2026-11', admin.id),
      generateMonthlyCharges(workspace.id, '2026-11', admin.id),
    ]);

    expect(await getUnitBalance(workspace.id, unit.id)).toBe(35000);
  });

  it('charges only the new unit when run again later in the month', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await createUnitIn(workspace.id, '101');
    await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });
    await generateMonthlyCharges(workspace.id, '2026-11', admin.id);
    const newUnit = await createUnitIn(workspace.id, '102');

    const result = await generateMonthlyCharges(workspace.id, '2026-11', admin.id);

    expect(result).toEqual({ created: 1, skipped: 1 });
    expect(await getUnitBalance(workspace.id, newUnit.id)).toBe(35000);
  });

  it('charges again for a new period', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);
    await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });
    await generateMonthlyCharges(workspace.id, '2026-11', admin.id);

    await generateMonthlyCharges(workspace.id, '2026-12', admin.id);

    expect(await getUnitBalance(workspace.id, unit.id)).toBe(70000);
  });

  it('refuses when there is no fee plan', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await createUnitIn(workspace.id);

    await expect(generateMonthlyCharges(workspace.id, '2026-11', admin.id)).rejects.toThrow(
      'Set a fee plan before generating charges.',
    );
  });

  it('refuses an invalid period', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });

    await expect(generateMonthlyCharges(workspace.id, '2026-13', admin.id)).rejects.toThrow(
      'The period must look like 2026-11.',
    );
  });
});

describe('getUnitBalance', () => {
  it('returns zero for a unit with no entries', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);

    expect(await getUnitBalance(workspace.id, unit.id)).toBe(0);
  });

  it('subtracts payments from charges', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);
    await addCharge(workspace.id, unit.id, admin.id, 35000, '2026-10');
    await addCharge(workspace.id, unit.id, admin.id, 35000, '2026-11');
    await recordPayment(workspace.id, admin.id, {
      unitId: unit.id,
      amountPiasters: 50000,
      description: '',
    });

    expect(await getUnitBalance(workspace.id, unit.id)).toBe(20000);
  });

  it('only counts entries of the same unit', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unitA = await createUnitIn(workspace.id, '101');
    const unitB = await createUnitIn(workspace.id, '102');
    await addCharge(workspace.id, unitA.id, admin.id, 35000, '2026-11');

    expect(await getUnitBalance(workspace.id, unitB.id)).toBe(0);
  });
});

describe('listUnitBalances', () => {
  it('returns the balance of every unit, including units without entries', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const paid = await createUnitIn(workspace.id, '101');
    const empty = await createUnitIn(workspace.id, '102');
    await addCharge(workspace.id, paid.id, admin.id, 35000, '2026-11');
    await recordPayment(workspace.id, admin.id, {
      unitId: paid.id,
      amountPiasters: 10000,
      description: '',
    });

    const balances = await listUnitBalances(workspace.id);

    expect(balances.map((unit) => [unit.id, unit.balance])).toEqual([
      [paid.id, 25000],
      [empty.id, 0],
    ]);
  });
});

describe('getUnitStatement', () => {
  it('shows the running balance after each entry', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);
    await addCharge(workspace.id, unit.id, admin.id, 35000, '2026-10');
    await recordPayment(workspace.id, admin.id, {
      unitId: unit.id,
      amountPiasters: 20000,
      description: '',
    });
    await addCharge(workspace.id, unit.id, admin.id, 35000, '2026-11');

    const statement = await getUnitStatement(workspace.id, unit.id);

    expect(statement.map((entry) => entry.balanceAfter)).toEqual([35000, 15000, 50000]);
  });

  it('refuses a unit from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherUnit = await createUnitIn(other.workspace.id);

    await expect(getUnitStatement(mine.workspace.id, otherUnit.id)).rejects.toThrow(
      'Unit not found.',
    );
  });
});

describe('getOwedTotal', () => {
  it('adds what units owe and ignores units in credit', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const owing = await createUnitIn(workspace.id, '101');
    const credit = await createUnitIn(workspace.id, '102');
    await addCharge(workspace.id, owing.id, admin.id, 150_000, '2026-11');
    await recordPayment(workspace.id, admin.id, {
      unitId: credit.id,
      amountPiasters: 20_000,
      description: '',
    });

    expect(await getOwedTotal(workspace.id)).toBe(150_000);
  });
});

describe('voidPayment', () => {
  it('adds an opposite entry that brings the balance back and keeps both on the statement', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);
    await addCharge(workspace.id, unit.id, admin.id, 35000, '2026-11');
    const payment = await recordPayment(workspace.id, admin.id, {
      unitId: unit.id,
      amountPiasters: 10000,
      description: '',
    });

    const reversal = await voidPayment(workspace.id, admin.id, {
      ledgerEntryId: payment.id,
      reason: 'Recorded twice',
    });

    expect(reversal).toMatchObject({
      type: 'PAYMENT',
      amountPiasters: 10000,
      reversesId: payment.id,
    });
    expect(await getUnitBalance(workspace.id, unit.id)).toBe(35000);
    const statement = await getUnitStatement(workspace.id, unit.id);
    expect(statement.map((entry) => Boolean(entry.reversal))).toEqual([false, true, false]);
  });

  it('refuses a second cancel, a cancel of the cancel, a charge and another workspace', async () => {
    const mine = await createWorkspaceWithAdmin();
    const other = await createWorkspaceWithAdmin('other@test.com');
    const unit = await createUnitIn(mine.workspace.id);
    const charge = await addCharge(mine.workspace.id, unit.id, mine.admin.id, 35000, '2026-11');
    const payment = await recordPayment(mine.workspace.id, mine.admin.id, {
      unitId: unit.id,
      amountPiasters: 10000,
      description: '',
    });
    const cancel = (workspaceId: string, ledgerEntryId: string) =>
      voidPayment(workspaceId, mine.admin.id, { ledgerEntryId, reason: 'x' });

    await expect(cancel(other.workspace.id, payment.id)).rejects.toThrow('already cancelled');
    await expect(cancel(mine.workspace.id, charge.id)).rejects.toThrow('already cancelled');
    const reversal = await cancel(mine.workspace.id, payment.id);
    await expect(cancel(mine.workspace.id, payment.id)).rejects.toThrow('already cancelled');
    await expect(cancel(mine.workspace.id, reversal.id)).rejects.toThrow('already cancelled');
  });
});
