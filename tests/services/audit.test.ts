import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma, type DbClient } from '@/server/db';
import {
  AUDIT_PAGE_SIZE,
  listAuditActors,
  listAuditForExport,
  listAuditLog,
  recordAudit,
  withAudit,
} from '@/server/services/audit';
import { recordPayment } from '@/server/services/ledger';
import { getAuditLabel } from '@/lib/audit';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

describe('withAudit', () => {
  async function setupUnit() {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const building = await prisma.building.create({
      data: { workspaceId: workspace.id, name: 'Block A' },
    });
    const unit = await prisma.unit.create({
      data: {
        workspaceId: workspace.id,
        buildingId: building.id,
        number: '1',
        floor: 1,
        areaSqm: 90,
      },
    });
    return { workspace, admin, unit };
  }

  const pay = (workspaceId: string, adminId: string, unitId: string) => (transaction: DbClient) =>
    recordPayment(
      workspaceId,
      adminId,
      { unitId, amountPiasters: 5000, description: '' },
      transaction,
    );

  it('saves the payment and its audit entry together', async () => {
    const { workspace, admin, unit } = await setupUnit();

    await withAudit(pay(workspace.id, admin.id, unit.id), () => ({
      workspaceId: workspace.id,
      actorId: admin.id,
      action: 'payment.recorded',
      details: { unitId: unit.id, amountPiasters: 5000 },
    }));

    expect(await prisma.ledgerEntry.count({ where: { unitId: unit.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: 'payment.recorded' } })).toBe(1);
  });

  it('rolls the payment back when the audit entry cannot be written', async () => {
    const { workspace, admin, unit } = await setupUnit();

    await expect(
      withAudit(pay(workspace.id, admin.id, unit.id), () => ({
        workspaceId: 'missing-workspace',
        actorId: admin.id,
        action: 'payment.recorded',
      })),
    ).rejects.toThrow();

    expect(await prisma.ledgerEntry.count({ where: { unitId: unit.id } })).toBe(0);
  });

  it('writes no entry when entryFor returns null', async () => {
    const { workspace, admin, unit } = await setupUnit();

    await withAudit(pay(workspace.id, admin.id, unit.id), () => null);

    expect(await prisma.auditLog.count()).toBe(0);
  });
});

describe('recordAudit', () => {
  it('stores who did what with the details', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();

    await recordAudit({
      workspaceId: workspace.id,
      actorId: admin.id,
      action: 'payment.recorded',
      targetId: 'unit-1',
      details: { unitId: 'unit-1', amountPiasters: 35000 },
    });

    const entry = await prisma.auditLog.findFirstOrThrow({ where: { workspaceId: workspace.id } });
    expect(entry).toMatchObject({
      actorId: admin.id,
      action: 'payment.recorded',
      targetId: 'unit-1',
      details: { unitId: 'unit-1', amountPiasters: 35000 },
    });
  });

  it('never breaks the action that called it when it cannot be saved', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(
      recordAudit({ workspaceId: 'missing-workspace', actorId: null, action: 'poll.closed' }),
    ).resolves.toBeUndefined();

    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe('listAuditLog', () => {
  it('shows the newest first with the name of who did it', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await recordAudit({ workspaceId: workspace.id, actorId: admin.id, action: 'poll.created' });
    await recordAudit({
      workspaceId: workspace.id,
      actorId: null,
      action: 'fees.charges_generated',
    });

    const { entries } = await listAuditLog(workspace.id);

    expect(entries.map((entry) => entry.action)).toEqual([
      'fees.charges_generated',
      'poll.created',
    ]);
    expect(entries[0].actor).toBeNull();
    expect(entries[1].actor?.name).toBe(admin.name);
  });

  it('only returns entries of the same workspace', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const other = await createWorkspaceWithAdmin('other@test.com');
    await recordAudit({ workspaceId: other.workspace.id, actorId: null, action: 'poll.closed' });

    const { entries } = await listAuditLog(workspace.id);

    expect(entries).toHaveLength(0);
  });

  it('pages through older entries', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const start = Date.now();
    await prisma.auditLog.createMany({
      data: Array.from({ length: AUDIT_PAGE_SIZE + 5 }, (_, index) => ({
        workspaceId: workspace.id,
        action: 'poll.closed',
        targetId: `poll-${index}`,
        createdAt: new Date(start + index * 1000),
      })),
    });

    const first = await listAuditLog(workspace.id);
    expect(first.entries).toHaveLength(AUDIT_PAGE_SIZE);
    expect(first.nextBefore).not.toBeNull();

    const second = await listAuditLog(workspace.id, { before: first.nextBefore! });
    expect(second.entries).toHaveLength(5);
    expect(second.nextBefore).toBeNull();
    expect(second.entries[0].targetId).toBe('poll-4');
  });

  it('ignores a cursor from another workspace', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const other = await createWorkspaceWithAdmin('other@test.com');
    await recordAudit({ workspaceId: workspace.id, actorId: null, action: 'poll.closed' });
    await recordAudit({ workspaceId: other.workspace.id, actorId: null, action: 'poll.closed' });
    const foreign = await prisma.auditLog.findFirstOrThrow({
      where: { workspaceId: other.workspace.id },
    });

    const { entries } = await listAuditLog(workspace.id, { before: foreign.id });

    expect(entries).toHaveLength(1);
    expect(entries[0].workspaceId).toBe(workspace.id);
  });
});

describe('getAuditLabel', () => {
  it('reads the action in plain words and falls back to the raw name', () => {
    expect(getAuditLabel('payment.recorded')).toBe('Recorded a payment');
    expect(getAuditLabel('something.new')).toBe('something.new');
  });
});

describe('audit filters', () => {
  it('filters by person, automatic entries and kind of action', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await recordAudit({ workspaceId: workspace.id, actorId: admin.id, action: 'payment.recorded' });
    await recordAudit({ workspaceId: workspace.id, actorId: admin.id, action: 'poll.closed' });
    await recordAudit({
      workspaceId: workspace.id,
      actorId: null,
      action: 'fees.charges_generated',
    });

    const byAdmin = await listAuditLog(workspace.id, { actor: admin.id });
    const automatic = await listAuditLog(workspace.id, { actor: 'system' });
    const polls = await listAuditLog(workspace.id, { actionPrefixes: ['poll.'] });
    const exported = await listAuditForExport(workspace.id, {
      actionPrefixes: ['payment.', 'fees.'],
    });

    expect(byAdmin.entries).toHaveLength(2);
    expect(automatic.entries.map((entry) => entry.action)).toEqual(['fees.charges_generated']);
    expect(polls.entries.map((entry) => entry.action)).toEqual(['poll.closed']);
    expect(exported.map((entry) => entry.action).sort()).toEqual([
      'fees.charges_generated',
      'payment.recorded',
    ]);
    expect(await listAuditActors(workspace.id)).toEqual([{ id: admin.id, name: admin.name }]);
  });
});
