import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { runMonthlyCharges } from '@/server/jobs/monthly-charges';
import { updateFeePlan } from '@/server/services/ledger';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

const NOVEMBER = new Date('2026-11-01T03:00:00Z');

async function workspaceWithUnit(email: string, withPlan: boolean) {
  const { workspace } = await createWorkspaceWithAdmin(email);
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  await prisma.unit.create({
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '101',
      floor: 1,
      areaSqm: 100,
    },
  });
  if (withPlan) {
    await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 35000 });
  }
  return workspace;
}

describe('runMonthlyCharges', () => {
  it('charges every workspace that has a fee plan, as an automatic entry', async () => {
    const first = await workspaceWithUnit('first@test.com', true);
    const second = await workspaceWithUnit('second@test.com', true);
    const noPlan = await workspaceWithUnit('none@test.com', false);

    const summary = await runMonthlyCharges(NOVEMBER);

    expect(summary.period).toBe('2026-11');
    expect(summary.results).toHaveLength(2);
    const charges = await prisma.ledgerEntry.findMany({ where: { type: 'CHARGE' } });
    expect(charges.map((charge) => charge.workspaceId).sort()).toEqual(
      [first.id, second.id].sort(),
    );
    expect(charges.every((charge) => charge.createdById === null)).toBe(true);
    expect(charges.some((charge) => charge.workspaceId === noPlan.id)).toBe(false);
  });

  it('charges nothing more when it runs twice in the same month', async () => {
    await workspaceWithUnit('first@test.com', true);
    await runMonthlyCharges(NOVEMBER);

    await runMonthlyCharges(NOVEMBER);

    expect(await prisma.ledgerEntry.count({ where: { type: 'CHARGE' } })).toBe(1);
  });

  it('records the run in the activity log only when it charged something', async () => {
    const workspace = await workspaceWithUnit('first@test.com', true);

    await runMonthlyCharges(NOVEMBER);
    await runMonthlyCharges(NOVEMBER);

    const entries = await prisma.auditLog.findMany({ where: { workspaceId: workspace.id } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      actorId: null,
      action: 'fees.charges_generated',
      details: { period: '2026-11', created: 1, skipped: 0 },
    });
  });
});
