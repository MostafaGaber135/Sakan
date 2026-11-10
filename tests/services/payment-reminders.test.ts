import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { sendEmails, type EmailMessage } from '@/server/email';
import { runPaymentReminders } from '@/server/jobs/payment-reminders';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

vi.mock('@/server/email', () => ({
  sendEmails: vi.fn(async (messages: EmailMessage[]) => ({ sent: messages.length, failed: 0 })),
}));

const sentMessages = () => vi.mocked(sendEmails).mock.calls.flatMap(([messages]) => messages);

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(sendEmails).mockClear();
});

const NOVEMBER_10 = new Date('2026-11-10T07:00:00Z');
const DECEMBER_10 = new Date('2026-12-10T07:00:00Z');

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  const owing = await prisma.unit.create({
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '101',
      floor: 1,
      areaSqm: 100,
    },
  });
  const settled = await prisma.unit.create({
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '102',
      floor: 1,
      areaSqm: 100,
    },
  });

  const { user: debtor } = await addMember(workspace.id, 'debtor@test.com');
  const { user: neighbor } = await addMember(workspace.id, 'neighbor@test.com');
  await prisma.unitResident.createMany({
    data: [
      { unitId: owing.id, userId: debtor.id, type: 'OWNER' },
      { unitId: settled.id, userId: neighbor.id, type: 'OWNER' },
    ],
  });
  await prisma.ledgerEntry.create({
    data: {
      workspaceId: workspace.id,
      unitId: owing.id,
      type: 'CHARGE',
      amountPiasters: 35000,
      period: '2026-11',
      description: 'Monthly fee 2026-11',
      createdById: admin.id,
    },
  });

  return { workspace, owing, debtor };
}

describe('runPaymentReminders', () => {
  it('emails only the residents of units that owe money', async () => {
    const { debtor } = await setup();

    const summary = await runPaymentReminders(NOVEMBER_10);

    expect(summary.emailed).toBe(1);
    expect(sentMessages()).toHaveLength(1);
    expect(sentMessages()[0]).toEqual(
      expect.objectContaining({
        to: debtor.email,
        subject: expect.stringContaining('350.00 EGP'),
      }),
    );
  });

  it('does not email again when it runs twice in the same month', async () => {
    await setup();
    await runPaymentReminders(NOVEMBER_10);

    const second = await runPaymentReminders(NOVEMBER_10);

    expect(second).toEqual({ period: '2026-11', emailed: 0, failed: 0, alreadyReminded: 1 });
    expect(sentMessages()).toHaveLength(1);
  });

  it('reminds again in the next month', async () => {
    await setup();
    await runPaymentReminders(NOVEMBER_10);

    await runPaymentReminders(DECEMBER_10);

    expect(sentMessages()).toHaveLength(2);
  });

  it('reports reminders the provider failed to deliver', async () => {
    await setup();
    vi.mocked(sendEmails).mockResolvedValueOnce({ sent: 0, failed: 1 });

    const summary = await runPaymentReminders(NOVEMBER_10);

    expect(summary).toEqual(expect.objectContaining({ emailed: 0, failed: 1 }));
  });
});
