import { beforeEach, describe, expect, it } from 'vitest';
import type { MemberRole } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { runAssistantTool, type AssistantViewer } from '@/server/assistant/tools';
import { formatPiasters } from '@/lib/money';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function createUnit(workspaceId: string, buildingId: string, number: string) {
  return prisma.unit.create({
    data: { workspaceId, buildingId, number, floor: 1, areaSqm: 100 },
  });
}

async function charge(workspaceId: string, unitId: string, amountPiasters: number) {
  await prisma.ledgerEntry.create({
    data: { workspaceId, unitId, type: 'CHARGE', amountPiasters, description: 'Monthly fee' },
  });
}

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  const mine = await createUnit(workspace.id, building.id, 'A-101');
  const theirs = await createUnit(workspace.id, building.id, 'A-102');
  const { user: resident } = await addMember(workspace.id, 'resident@test.com');
  await prisma.unitResident.create({
    data: { unitId: mine.id, userId: resident.id, type: 'OWNER', startDate: new Date() },
  });
  await charge(workspace.id, mine.id, 50_000);
  await charge(workspace.id, theirs.id, 120_000);
  return { workspace, admin, resident, mine, theirs };
}

function viewer(workspaceId: string, userId: string, role: MemberRole): AssistantViewer {
  return { workspaceId, userId, role, now: new Date() };
}

async function call(who: AssistantViewer, name: string, input: unknown) {
  const result = await runAssistantTool(who, name, input);
  return { ...result, data: result.isError ? null : JSON.parse(result.content) };
}

describe('my_units', () => {
  it("lists only the person's own units with their balance", async () => {
    const { workspace, resident } = await setup();

    const { data } = await call(viewer(workspace.id, resident.id, 'RESIDENT'), 'my_units', {});

    expect(data).toEqual([{ unit: 'A-101', building: 'Block A', balance: formatPiasters(50_000) }]);
  });
});

describe('unit_statement', () => {
  it('lets a resident read their own unit, matching the number loosely', async () => {
    const { workspace, resident } = await setup();

    const { data } = await call(viewer(workspace.id, resident.id, 'RESIDENT'), 'unit_statement', {
      unitNumber: ' a-101 ',
    });

    expect(data).toHaveLength(1);
    expect(data[0].balance).toBe(formatPiasters(50_000));
    expect(data[0].recent).toHaveLength(1);
  });

  it("refuses a resident another unit's account", async () => {
    const { workspace, resident } = await setup();

    const { data } = await call(viewer(workspace.id, resident.id, 'RESIDENT'), 'unit_statement', {
      unitNumber: 'A-102',
    });

    expect(data).toEqual({ denied: expect.any(String) });
  });

  it('lets the treasurer read any unit', async () => {
    const { workspace } = await setup();
    const { user: treasurer } = await addMember(workspace.id, 'money@test.com', 'TREASURER');

    const { data } = await call(viewer(workspace.id, treasurer.id, 'TREASURER'), 'unit_statement', {
      unitNumber: 'A-102',
    });

    expect(data[0].balance).toBe(formatPiasters(120_000));
  });

  it('never reaches a unit in another building', async () => {
    await setup();
    const other = await createWorkspaceWithAdmin('other@test.com');

    const { data } = await call(
      viewer(other.workspace.id, other.admin.id, 'ADMIN'),
      'unit_statement',
      {
        unitNumber: 'A-101',
      },
    );

    expect(data).toEqual({ denied: expect.any(String) });
  });
});

describe('units_owing', () => {
  it('lists owing units, largest first, for the admin', async () => {
    const { workspace, admin } = await setup();

    const { data } = await call(viewer(workspace.id, admin.id, 'ADMIN'), 'units_owing', {});

    expect(data.count).toBe(2);
    expect(data.units.map((unit: { unit: string }) => unit.unit)).toEqual(['A-102', 'A-101']);
  });

  it.each<MemberRole>(['RESIDENT', 'STAFF'])('refuses a %s', async (role) => {
    const { workspace } = await setup();
    const { user } = await addMember(workspace.id, `${role.toLowerCase()}2@test.com`, role);

    const { data } = await call(viewer(workspace.id, user.id, role), 'units_owing', {});

    expect(data).toEqual({ denied: expect.any(String) });
  });
});

describe('polls', () => {
  it('refuses staff, who do not vote', async () => {
    const { workspace } = await setup();
    const { user: staff } = await addMember(workspace.id, 'staff@test.com', 'STAFF');

    const { data } = await call(viewer(workspace.id, staff.id, 'STAFF'), 'polls', {});

    expect(data).toEqual({ denied: expect.any(String) });
  });
});

describe('fund_balance', () => {
  it('gives a resident the fund as collected minus spent', async () => {
    const { workspace, admin, resident, mine } = await setup();
    await prisma.ledgerEntry.create({
      data: {
        workspaceId: workspace.id,
        unitId: mine.id,
        type: 'PAYMENT',
        amountPiasters: -30_000,
        description: 'Payment',
      },
    });
    await prisma.expense.create({
      data: {
        workspaceId: workspace.id,
        category: 'WATER',
        amountPiasters: 10_000,
        description: 'Water',
        spentOn: new Date(),
        createdById: admin.id,
      },
    });

    const { data } = await call(viewer(workspace.id, resident.id, 'RESIDENT'), 'fund_balance', {});

    expect(data).toEqual({
      balance: formatPiasters(20_000),
      collected: formatPiasters(30_000),
      spent: formatPiasters(10_000),
    });
  });

  it('refuses staff, who do not see the fund', async () => {
    const { workspace } = await setup();
    const { user: staff } = await addMember(workspace.id, 'staff@test.com', 'STAFF');

    const { data } = await call(viewer(workspace.id, staff.id, 'STAFF'), 'fund_balance', {});

    expect(data).toEqual({ denied: expect.any(String) });
  });
});

describe('runAssistantTool', () => {
  it('reports an input that does not match the tool', async () => {
    const { workspace, admin } = await setup();

    const result = await runAssistantTool(viewer(workspace.id, admin.id, 'ADMIN'), 'expenses', {
      month: 'November',
    });

    expect(result.isError).toBe(true);
    expect(result.content).toContain('INVALID_JSON');
  });

  it('reports an unknown tool', async () => {
    const { workspace, admin } = await setup();

    const result = await runAssistantTool(
      viewer(workspace.id, admin.id, 'ADMIN'),
      'record_payment',
      {},
    );

    expect(result).toEqual({ isError: true, content: 'Unknown tool: record_payment' });
  });
});
