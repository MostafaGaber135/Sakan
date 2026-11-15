import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  getExpenseSummary,
  getFundBalance,
  listExpenses,
  recordExpense,
  voidExpense,
} from '@/server/services/expense';
import { getUnitBalance, recordPayment } from '@/server/services/ledger';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';
beforeEach(async () => {
  await resetDatabase();
});

async function createUnitIn(workspaceId: string, number: string, areaSqm = 100, occupants = 1) {
  const building = await prisma.building.create({
    data: { workspaceId, name: `Block ${number}` },
  });
  return prisma.unit.create({
    data: { workspaceId, buildingId: building.id, number, floor: 1, areaSqm, occupants },
  });
}

function expenseInput(overrides: Partial<Parameters<typeof recordExpense>[2]> = {}) {
  return {
    category: 'WATER' as const,
    amountPiasters: 300000,
    description: 'Water bill',
    spentOn: '2026-11-15',
    splitMethod: null,
    ...overrides,
  };
}

describe('recordExpense', () => {
  it('records an expense paid from the fund without charging any unit', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id, '101');

    const expense = await recordExpense(workspace.id, admin.id, expenseInput());

    expect(expense.amountPiasters).toBe(300000);
    expect(expense.splitMethod).toBeNull();
    expect(await getUnitBalance(workspace.id, unit.id)).toBe(0);
  });

  it('splits a bill equally and links every share to the expense', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await createUnitIn(workspace.id, '101');
    await createUnitIn(workspace.id, '102');
    await createUnitIn(workspace.id, '103');

    const expense = await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ splitMethod: 'EQUAL' }),
    );

    const shares = await prisma.ledgerEntry.findMany({ where: { expenseId: expense.id } });
    expect(shares).toHaveLength(3);
    expect(shares.every((share) => share.amountPiasters === 100000)).toBe(true);
  });

  it('splits by area', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const small = await createUnitIn(workspace.id, '101', 100);
    const large = await createUnitIn(workspace.id, '102', 200);

    await recordExpense(workspace.id, admin.id, expenseInput({ splitMethod: 'BY_AREA' }));

    expect(await getUnitBalance(workspace.id, small.id)).toBe(100000);
    expect(await getUnitBalance(workspace.id, large.id)).toBe(200000);
  });

  it('splits by occupants and skips empty units', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const family = await createUnitIn(workspace.id, '101', 100, 4);
    const single = await createUnitIn(workspace.id, '102', 100, 1);
    const empty = await createUnitIn(workspace.id, '103', 100, 0);

    const expense = await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ amountPiasters: 50000, splitMethod: 'BY_OCCUPANTS' }),
    );

    expect(await getUnitBalance(workspace.id, family.id)).toBe(40000);
    expect(await getUnitBalance(workspace.id, single.id)).toBe(10000);
    expect(await getUnitBalance(workspace.id, empty.id)).toBe(0);
    expect(await prisma.ledgerEntry.count({ where: { expenseId: expense.id } })).toBe(2);
  });

  it('gives the leftover piaster to the first unit', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const first = await createUnitIn(workspace.id, '101');
    const second = await createUnitIn(workspace.id, '102');
    const third = await createUnitIn(workspace.id, '103');

    await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ amountPiasters: 100, splitMethod: 'EQUAL' }),
    );

    expect(await getUnitBalance(workspace.id, first.id)).toBe(34);
    expect(await getUnitBalance(workspace.id, second.id)).toBe(33);
    expect(await getUnitBalance(workspace.id, third.id)).toBe(33);
  });

  it('saves nothing when there are no units to split the bill on', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();

    await expect(
      recordExpense(workspace.id, admin.id, expenseInput({ splitMethod: 'EQUAL' })),
    ).rejects.toThrow('Add units before splitting a bill.');
    expect(await prisma.expense.count()).toBe(0);
  });

  it('refuses to split by occupants when every unit is empty', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await createUnitIn(workspace.id, '101', 100, 0);

    await expect(
      recordExpense(workspace.id, admin.id, expenseInput({ splitMethod: 'BY_OCCUPANTS' })),
    ).rejects.toThrow('No unit has anything to split this bill by.');
    expect(await prisma.expense.count()).toBe(0);
  });
});

describe('listExpenses', () => {
  it('returns only the expenses of that month and workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    await recordExpense(mine.workspace.id, mine.admin.id, expenseInput({ spentOn: '2026-11-01' }));
    await recordExpense(mine.workspace.id, mine.admin.id, expenseInput({ spentOn: '2026-11-30' }));
    await recordExpense(mine.workspace.id, mine.admin.id, expenseInput({ spentOn: '2026-12-01' }));
    await recordExpense(
      other.workspace.id,
      other.admin.id,
      expenseInput({ spentOn: '2026-11-15' }),
    );

    const expenses = await listExpenses(mine.workspace.id, '2026-11');

    expect(expenses.map((expense) => expense.spentOn.toISOString().slice(0, 10))).toEqual([
      '2026-11-01',
      '2026-11-30',
    ]);
  });
});

describe('getExpenseSummary', () => {
  it('totals the month by category, largest first', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ category: 'WATER', amountPiasters: 30000 }),
    );
    await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ category: 'WATER', amountPiasters: 20000 }),
    );
    await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ category: 'ELECTRICITY', amountPiasters: 80000 }),
    );
    await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ category: 'WATER', amountPiasters: 99999, spentOn: '2026-12-01' }),
    );

    const summary = await getExpenseSummary(workspace.id, '2026-11');

    expect(summary.byCategory).toEqual([
      { category: 'ELECTRICITY', totalPiasters: 80000 },
      { category: 'WATER', totalPiasters: 50000 },
    ]);
    expect(summary.totalPiasters).toBe(130000);
  });
});

describe('getFundBalance', () => {
  it('subtracts every expense from every payment collected', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnitIn(workspace.id, '101');
    await recordPayment(workspace.id, admin.id, {
      unitId: unit.id,
      amountPiasters: 50000,
      description: '',
    });
    await recordExpense(workspace.id, admin.id, expenseInput({ amountPiasters: 20000 }));
    await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ amountPiasters: 10000, splitMethod: 'EQUAL' }),
    );

    const fund = await getFundBalance(workspace.id);

    expect(fund).toEqual({
      collectedPiasters: 50000,
      spentPiasters: 30000,
      balancePiasters: 20000,
    });
  });

  it('ignores other workspaces', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    await recordExpense(other.workspace.id, other.admin.id, expenseInput());

    const fund = await getFundBalance(mine.workspace.id);

    expect(fund.balancePiasters).toBe(0);
  });
});

describe('voidExpense', () => {
  it('keeps the expense marked, reverses every share and stops counting it', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const first = await createUnitIn(workspace.id, '101');
    const second = await createUnitIn(workspace.id, '102');
    await recordPayment(workspace.id, admin.id, {
      unitId: first.id,
      amountPiasters: 500000,
      description: '',
    });
    const expense = await recordExpense(
      workspace.id,
      admin.id,
      expenseInput({ splitMethod: 'EQUAL' }),
    );

    const voided = await voidExpense(workspace.id, admin.id, {
      expenseId: expense.id,
      reason: 'Entered twice',
    });

    expect(voided.voidedAt).not.toBeNull();
    expect(voided.voidReason).toBe('Entered twice');
    expect(await getUnitBalance(workspace.id, second.id)).toBe(0);
    expect(await getUnitBalance(workspace.id, first.id)).toBe(-500000);
    expect((await getFundBalance(workspace.id)).spentPiasters).toBe(0);
    expect((await getExpenseSummary(workspace.id, '2026-11')).totalPiasters).toBe(0);
    expect(await listExpenses(workspace.id, '2026-11')).toHaveLength(1);
  });

  it('refuses to cancel the same expense twice or one from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin();
    const other = await createWorkspaceWithAdmin('other@test.com');
    await createUnitIn(mine.workspace.id, '101');
    const expense = await recordExpense(
      mine.workspace.id,
      mine.admin.id,
      expenseInput({ splitMethod: 'EQUAL' }),
    );

    await expect(
      voidExpense(other.workspace.id, other.admin.id, { expenseId: expense.id, reason: 'x' }),
    ).rejects.toThrow('Expense not found or already cancelled.');
    await voidExpense(mine.workspace.id, mine.admin.id, { expenseId: expense.id, reason: 'x' });
    await expect(
      voidExpense(mine.workspace.id, mine.admin.id, { expenseId: expense.id, reason: 'x' }),
    ).rejects.toThrow('Expense not found or already cancelled.');
    expect(await prisma.ledgerEntry.count({ where: { reversesId: { not: null } } })).toBe(1);
  });
});
