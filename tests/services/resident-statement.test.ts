import { beforeEach, describe, expect, it } from 'vitest';
import type { MemberRole } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { loadUnitStatement } from '@/server/statement';
import { getViewableAttachment } from '@/server/services/attachment';
import { voidCharge } from '@/server/services/ledger';
import { createResidency, updateMoveInDate } from '@/server/services/resident';
import { runAssistantTool } from '@/server/assistant/tools';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

/**
 * Unit 101: Hany owned it until 31 May 2026 and paid with a receipt. Nour moved in on 1 June
 * (added to Sakan only on 20 June, so her stay first defaulted to that day) and paid on 10 June.
 */
async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const workspaceId = workspace.id;
  const building = await prisma.building.create({ data: { workspaceId, name: 'Block A' } });
  const unit = await prisma.unit.create({
    data: { workspaceId, buildingId: building.id, number: '101', floor: 1, areaSqm: 100 },
  });
  const { user: hany } = await addMember(workspaceId, 'hany@test.com');
  const { user: nour } = await addMember(workspaceId, 'nour@test.com');
  await prisma.unitResident.create({
    data: {
      unitId: unit.id,
      userId: hany.id,
      type: 'OWNER',
      startDate: new Date('2025-01-01T00:00:00Z'),
      endDate: new Date('2026-05-31T09:00:00Z'),
    },
  });
  const stay = await prisma.unitResident.create({
    data: {
      unitId: unit.id,
      userId: nour.id,
      type: 'OWNER',
      startDate: new Date('2026-06-20T00:00:00Z'),
    },
  });

  const entry = (
    createdAt: string,
    type: 'CHARGE' | 'PAYMENT',
    amountPiasters: number,
    description: string,
  ) =>
    prisma.ledgerEntry.create({
      data: {
        workspaceId,
        unitId: unit.id,
        type,
        amountPiasters,
        description,
        createdById: admin.id,
        createdAt: new Date(createdAt),
      },
    });
  const oldCharge = await entry('2026-05-01T08:00:00Z', 'CHARGE', 50_000, 'Monthly fee 2026-05');
  const hanyPaid = await entry('2026-05-10T08:00:00Z', 'PAYMENT', -30_000, 'Hany cash');
  const nourPaid = await entry('2026-06-10T08:00:00Z', 'PAYMENT', -20_000, 'Nour InstaPay');
  const receipt = (ledgerEntryId: string) =>
    prisma.attachment.create({
      data: {
        workspaceId,
        uploadedById: admin.id,
        ledgerEntryId,
        pathname: `receipts/${ledgerEntryId}.jpg`,
        contentType: 'image/jpeg',
        sizeBytes: 10,
      },
    });
  const hanyReceipt = await receipt(hanyPaid.id);
  const nourReceipt = await receipt(nourPaid.id);

  return { workspaceId, admin, unit, nour, stay, oldCharge, hanyReceipt, nourReceipt };
}

const as = (userId: string, role: MemberRole) => ({ userId, role });

describe('a resident’s statement', () => {
  it('hides their own earlier payment until the admin corrects the move-in date', async () => {
    const { workspaceId, unit, nour, stay } = await setup();

    const before = await loadUnitStatement(workspaceId, unit.id, as(nour.id, 'RESIDENT'));
    expect(before.entries.map((row) => [row.summary, row.amountPiasters])).toEqual([
      ['carried', 0],
    ]);

    await updateMoveInDate(workspaceId, stay.id, '2026-06-01');
    const after = await loadUnitStatement(workspaceId, unit.id, as(nour.id, 'RESIDENT'));

    expect(after.entries.map((row) => [row.summary, row.amountPiasters, row.balanceAfter])).toEqual(
      [
        ['carried', 20_000, 20_000],
        [null, -20_000, 0],
      ],
    );
    expect(JSON.stringify(after.entries)).not.toContain('Hany');
  });

  it('shows the admin every entry', async () => {
    const { workspaceId, admin, unit } = await setup();
    const { entries } = await loadUnitStatement(workspaceId, unit.id, as(admin.id, 'ADMIN'));
    expect(entries.map((row) => row.description)).toEqual([
      'Monthly fee 2026-05',
      'Hany cash',
      'Nour InstaPay',
    ]);
    expect(entries.every((row) => row.summary === null)).toBe(true);
  });

  it('shows a later cancellation of an earlier charge only as an adjustment', async () => {
    const { workspaceId, admin, unit, nour, stay, oldCharge } = await setup();
    await updateMoveInDate(workspaceId, stay.id, '2026-06-01');
    await voidCharge(workspaceId, admin.id, {
      ledgerEntryId: oldCharge.id,
      reason: 'Charged to Hany by mistake',
    });

    const { entries } = await loadUnitStatement(workspaceId, unit.id, as(nour.id, 'RESIDENT'));

    const last = entries.at(-1)!;
    expect(last).toMatchObject({ summary: 'adjustment', amountPiasters: -50_000, description: '' });
    expect(last.balanceAfter).toBe(-50_000);
    expect(JSON.stringify(entries)).not.toContain('Hany');
  });

  it('tells the admin which month a cancelled fee was for, and the later resident nothing', async () => {
    const { workspaceId, admin, unit, nour, stay } = await setup();
    await updateMoveInDate(workspaceId, stay.id, '2026-06-01');
    const may = await prisma.ledgerEntry.create({
      data: {
        workspaceId,
        unitId: unit.id,
        type: 'CHARGE',
        period: '2026-04',
        amountPiasters: 40_000,
        description: 'Monthly fee 2026-04',
        createdById: admin.id,
        createdAt: new Date('2026-04-01T08:00:00Z'),
      },
    });
    await voidCharge(workspaceId, admin.id, { ledgerEntryId: may.id, reason: 'Wrong unit' });

    const forAdmin = await loadUnitStatement(workspaceId, unit.id, as(admin.id, 'ADMIN'));
    expect(forAdmin.entries.at(-1)?.reverses).toEqual({
      period: '2026-04',
      description: 'Monthly fee 2026-04',
      expenseId: null,
    });

    const forNour = await loadUnitStatement(workspaceId, unit.id, as(nour.id, 'RESIDENT'));
    expect(forNour.entries.at(-1)).toMatchObject({ summary: 'adjustment', reverses: null });
    expect(JSON.stringify(forNour.entries)).not.toContain('2026-04');

    const tool = (userId: string, role: MemberRole) =>
      runAssistantTool({ workspaceId, userId, role, now: new Date() }, 'unit_statement', {
        unitNumber: '101',
      });
    expect((await tool(admin.id, 'ADMIN')).content).toContain('"cancelsPeriod":"2026-04"');
    const residentText = (await tool(nour.id, 'RESIDENT')).content;
    expect(residentText).not.toContain('cancelsPeriod');
    expect(residentText).not.toContain('2026-04');
  });

  it('gives receipts only for payments made during the resident’s own stay', async () => {
    const { workspaceId, nour, stay, hanyReceipt, nourReceipt } = await setup();
    const resident = { userId: nour.id, role: 'RESIDENT' as const };
    await updateMoveInDate(workspaceId, stay.id, '2026-06-01');

    expect(await getViewableAttachment(workspaceId, resident, nourReceipt.id)).not.toBeNull();
    expect(await getViewableAttachment(workspaceId, resident, hanyReceipt.id)).toBeNull();
  });

  it('gives the assistant the same view', async () => {
    const { workspaceId, nour, stay } = await setup();
    await updateMoveInDate(workspaceId, stay.id, '2026-06-01');

    const result = await runAssistantTool(
      { workspaceId, userId: nour.id, role: 'RESIDENT', now: new Date() },
      'unit_statement',
      { unitNumber: '101' },
    );

    const text = result.content;
    expect(text).toContain('BALANCE_CARRIED_OVER_AT_MOVE_IN');
    expect(text).toContain('Nour InstaPay');
    expect(text).not.toContain('Hany');
  });

  it('follows each unit separately for someone living in two units', async () => {
    const { workspaceId, unit, nour } = await setup();
    const building = await prisma.building.findFirstOrThrow({ where: { workspaceId } });
    const second = await prisma.unit.create({
      data: { workspaceId, buildingId: building.id, number: '102', floor: 1, areaSqm: 80 },
    });
    await prisma.ledgerEntry.create({
      data: {
        workspaceId,
        unitId: second.id,
        type: 'CHARGE',
        amountPiasters: 40_000,
        description: 'Monthly fee',
        createdAt: new Date('2026-06-15T08:00:00Z'),
      },
    });
    await createResidency(workspaceId, {
      unitId: second.id,
      userId: nour.id,
      type: 'TENANT',
      isRepresentative: false,
      movedIn: '2026-06-01',
    });

    const first = await loadUnitStatement(workspaceId, unit.id, as(nour.id, 'RESIDENT'));
    const other = await loadUnitStatement(workspaceId, second.id, as(nour.id, 'RESIDENT'));

    expect(first.entries.map((row) => row.summary)).toEqual(['carried']);
    expect(other.entries.map((row) => [row.summary, row.amountPiasters])).toEqual([[null, 40_000]]);
  });
});
