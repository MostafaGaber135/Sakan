import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

const viewer = vi.hoisted(() => ({ id: '' }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock('@/server/auth/auth', () => ({
  auth: { api: { getSession: async () => (viewer.id ? { user: { id: viewer.id } } : null) } },
}));

const { chargeAgainAction, recordPaymentAction, voidChargeAction } =
  await import('@/server/actions/ledger');
const { updateMoveInDateAction } = await import('@/server/actions/resident');
const { generateMonthlyCharges, getUnitBalance, updateFeePlan } =
  await import('@/server/services/ledger');

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) {
    data.set(name, value);
  }
  return data;
}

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
      areaSqm: 100,
    },
  });
  await updateFeePlan(workspace.id, { method: 'FIXED', amountPiasters: 50_000 });
  viewer.id = admin.id;
  return { workspaceId: workspace.id, adminId: admin.id, unitId: unit.id };
}

const audits = (action: string) => prisma.auditLog.findMany({ where: { action } });

beforeEach(async () => {
  await resetDatabase();
  viewer.id = '';
});

describe('recordPaymentAction', () => {
  it('records a double click once, with one audit entry', async () => {
    const { workspaceId, unitId } = await setup();
    const values = { unitId, amount: '500', description: 'cash', idempotencyKey: 'form-1' };

    const first = await recordPaymentAction(workspaceId, {}, form(values));
    const second = await recordPaymentAction(workspaceId, {}, form(values));

    expect(first).toMatchObject({ success: true, message: 'Payment recorded.' });
    expect(second).toMatchObject({ success: true, message: 'Payment already recorded.' });
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(1);
    expect(await audits('payment.recorded')).toHaveLength(1);
  });

  it('records one payment, with one audit entry, when retries arrive at the same moment', async () => {
    const { workspaceId, unitId } = await setup();
    const values = { unitId, amount: '500', description: '', idempotencyKey: 'form-2' };

    const results = await Promise.all(
      [1, 2, 3, 4].map(() => recordPaymentAction(workspaceId, {}, form(values))),
    );

    expect(results.every((result) => result.success)).toBe(true);
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(1);
    expect(await audits('payment.recorded')).toHaveLength(1);
    expect(await getUnitBalance(workspaceId, unitId)).toBe(-50_000);
  });

  it('refuses the same key with a different amount, with a clear message', async () => {
    const { workspaceId, unitId } = await setup();
    await recordPaymentAction(
      workspaceId,
      {},
      form({ unitId, amount: '500', idempotencyKey: 'form-3' }),
    );

    const result = await recordPaymentAction(
      workspaceId,
      {},
      form({ unitId, amount: '600', idempotencyKey: 'form-3' }),
    );

    expect(result.error).toBe(
      'This payment form was already used for a different payment. Reload the page and try again.',
    );
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(1);
  });

  it('still records a payment from a form that sends no key, like the live one', async () => {
    const { workspaceId, unitId } = await setup();
    await recordPaymentAction(workspaceId, {}, form({ unitId, amount: '500' }));
    await recordPaymentAction(workspaceId, {}, form({ unitId, amount: '500' }));
    expect(await prisma.ledgerEntry.count({ where: { type: 'PAYMENT' } })).toBe(2);
  });
});

describe('voidChargeAction and chargeAgainAction', () => {
  it('cancels a charge with a reason and an audit entry, and refuses a second time', async () => {
    const { workspaceId, unitId } = await setup();
    await generateMonthlyCharges(workspaceId, '2026-11', null);
    const charge = await prisma.ledgerEntry.findFirstOrThrow({ where: { type: 'CHARGE' } });

    const done = await voidChargeAction(workspaceId, charge.id, {}, form({ reason: 'Empty' }));
    const again = await voidChargeAction(workspaceId, charge.id, {}, form({ reason: 'Empty' }));
    const noReason = await voidChargeAction(workspaceId, charge.id, {}, form({ reason: ' ' }));

    expect(done).toMatchObject({ success: true, message: 'Charge cancelled.' });
    expect(again.error).toBe('Charge not found or already cancelled.');
    expect(noReason.fieldErrors?.reason?.[0]).toBe('Say why it is being cancelled.');
    const [entry] = await audits('charge.voided');
    expect(entry).toMatchObject({ targetId: charge.id });
    expect(entry.details).toMatchObject({
      unitId,
      amountPiasters: 50_000,
      period: '2026-11',
      reason: 'Empty',
    });
    expect(await getUnitBalance(workspaceId, unitId)).toBe(0);
  });

  it('charges a cancelled month again by hand, with an audit entry', async () => {
    const { workspaceId, unitId } = await setup();
    await generateMonthlyCharges(workspaceId, '2026-11', null);
    const charge = await prisma.ledgerEntry.findFirstOrThrow({ where: { type: 'CHARGE' } });
    await voidChargeAction(workspaceId, charge.id, {}, form({ reason: 'x' }));

    const result = await chargeAgainAction(workspaceId, unitId, {}, form({ period: '2026-11' }));
    const twice = await chargeAgainAction(workspaceId, unitId, {}, form({ period: '2026-11' }));

    expect(result).toMatchObject({ success: true, message: 'Charged 2026-11 again.' });
    expect(twice.error).toBe('This unit is already charged for 2026-11.');
    expect(await audits('charge.recharged')).toHaveLength(1);
    expect(await getUnitBalance(workspaceId, unitId)).toBe(50_000);
  });

  it('is refused to a resident', async () => {
    const { workspaceId, unitId } = await setup();
    await generateMonthlyCharges(workspaceId, '2026-11', null);
    const charge = await prisma.ledgerEntry.findFirstOrThrow({ where: { type: 'CHARGE' } });
    const { user } = await addMember(workspaceId, 'resident@test.com');
    viewer.id = user.id;

    await expect(
      voidChargeAction(workspaceId, charge.id, {}, form({ reason: 'x' })),
    ).rejects.toThrow('Forbidden');
    await expect(
      chargeAgainAction(workspaceId, unitId, {}, form({ period: '2026-11' })),
    ).rejects.toThrow('Forbidden');
    expect(await getUnitBalance(workspaceId, unitId)).toBe(50_000);
  });
});

describe('updateMoveInDateAction', () => {
  async function residency(workspaceId: string, unitId: string) {
    const { user } = await addMember(workspaceId, 'resident@test.com');
    return prisma.unitResident.create({
      data: { unitId, userId: user.id, type: 'OWNER', startDate: new Date('2026-12-01T00:00:00Z') },
    });
  }

  it('corrects the date, stored as that Cairo day, with an audit entry', async () => {
    const { workspaceId, unitId } = await setup();
    const stay = await residency(workspaceId, unitId);

    const result = await updateMoveInDateAction(
      workspaceId,
      stay.id,
      {},
      form({ movedIn: '2025-03-15' }),
    );

    expect(result).toMatchObject({ success: true, message: 'Move-in date saved.' });
    const after = await prisma.unitResident.findUniqueOrThrow({ where: { id: stay.id } });
    expect(after.startDate).toEqual(new Date('2025-03-15T00:00:00Z'));
    const [entry] = await audits('resident.move_in_changed');
    expect(entry.details).toEqual({ unitId, from: '2026-12-01', to: '2025-03-15' });
  });

  it('refuses a future date, a date after moving out, and an overlap with an earlier stay', async () => {
    const { workspaceId, unitId } = await setup();
    const { user } = await addMember(workspaceId, 'back@test.com');
    await prisma.unitResident.create({
      data: {
        unitId,
        userId: user.id,
        type: 'OWNER',
        startDate: new Date('2024-01-01T00:00:00Z'),
        endDate: new Date('2024-06-30T10:00:00Z'),
      },
    });
    const current = await prisma.unitResident.create({
      data: { unitId, userId: user.id, type: 'OWNER', startDate: new Date('2025-01-01T00:00:00Z') },
    });

    const future = await updateMoveInDateAction(
      workspaceId,
      current.id,
      {},
      form({ movedIn: '2099-01-01' }),
    );
    const overlap = await updateMoveInDateAction(
      workspaceId,
      current.id,
      {},
      form({ movedIn: '2024-06-30' }),
    );
    const fine = await updateMoveInDateAction(
      workspaceId,
      current.id,
      {},
      form({ movedIn: '2024-07-01' }),
    );

    expect(future.error).toBe('The move-in date cannot be in the future.');
    expect(overlap.error).toBe('This date overlaps an earlier stay in this unit.');
    expect(fine.success).toBe(true);
    expect(await audits('resident.move_in_changed')).toHaveLength(1);
  });

  it('is refused to anyone who cannot manage residents', async () => {
    const { workspaceId, unitId } = await setup();
    const stay = await residency(workspaceId, unitId);
    viewer.id = stay.userId;

    await expect(
      updateMoveInDateAction(workspaceId, stay.id, {}, form({ movedIn: '2020-01-01' })),
    ).rejects.toThrow('Forbidden');
  });
});
