import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  getFeePlan,
  getUnitBalance,
  getUnitStatement,
  recordPayment,
  setFeePlan,
} from '@/server/services/ledger';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function createUnitIn(workspaceId: string, number = '101') {
  const building = await prisma.building.create({
    data: { workspaceId, name: `Block ${number}` },
  });
  return prisma.unit.create({
    data: { workspaceId, buildingId: building.id, number, floor: 1, areaSqm: 120 },
  });
}

async function addCharge(workspaceId: string, unitId: string, createdById: string, amountPiasters: number, period: string) {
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

describe('setFeePlan', () => {
  it('creates the plan and then updates the same one', async () => {
    const { workspace } = await createWorkspaceWithAdmin();

    await setFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });
    await setFeePlan(workspace.id, { method: 'BY_AREA', amountPiasters: 300 });

    const plans = await prisma.feePlan.findMany({ where: { workspaceId: workspace.id } });
    expect(plans).toHaveLength(1);
    expect(plans[0].method).toBe('BY_AREA');
    expect(plans[0].amountPiasters).toBe(300);
  });

  it('refuses a zero amount', async () => {
    const { workspace } = await createWorkspaceWithAdmin();

    await expect(setFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 0 })).rejects.toThrow(
      'The amount must be a positive number of piasters.',
    );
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
    await recordPayment(workspace.id, admin.id, { unitId: unit.id, amountPiasters: 50000, description: '' });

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

describe('getUnitStatement', () => {
  it('shows the running balance after each entry', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id);
    await addCharge(workspace.id, unit.id, admin.id, 35000, '2026-10');
    await recordPayment(workspace.id, admin.id, { unitId: unit.id, amountPiasters: 20000, description: '' });
    await addCharge(workspace.id, unit.id, admin.id, 35000, '2026-11');

    const statement = await getUnitStatement(workspace.id, unit.id);

    expect(statement.map((entry) => entry.balanceAfter)).toEqual([35000, 15000, 50000]);
  });

  it('refuses a unit from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherUnit = await createUnitIn(other.workspace.id);

    await expect(getUnitStatement(mine.workspace.id, otherUnit.id)).rejects.toThrow('Unit not found.');
  });
});