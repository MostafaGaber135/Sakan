import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  getCollectedInPeriod,
  listUnitBalanceDetails,
  recordPayment,
} from '@/server/services/ledger';
import { castVote, createPoll, listPollSummaries } from '@/server/services/poll';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

const NOW = new Date('2026-10-31T12:00:00Z');

beforeEach(async () => {
  await resetDatabase();
});

async function createUnit(workspaceId: string, number: string) {
  const building = await prisma.building.findFirstOrThrow({ where: { workspaceId } });
  return prisma.unit.create({
    data: { workspaceId, buildingId: building.id, number, floor: 1, areaSqm: 100 },
  });
}

describe('listUnitBalanceDetails', () => {
  it('returns each unit with its balance, residents, representative and last payment', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const { user: tenant } = await addMember(workspace.id, 'tenant@test.com');
    const unit = await createUnit(workspace.id, 'A-301');
    await createUnit(workspace.id, 'A-302');
    await prisma.unitResident.createMany({
      data: [
        { unitId: unit.id, userId: tenant.id, type: 'TENANT' },
        { unitId: unit.id, userId: admin.id, type: 'OWNER', isRepresentative: true },
      ],
    });
    await prisma.ledgerEntry.create({
      data: {
        workspaceId: workspace.id,
        unitId: unit.id,
        type: 'CHARGE',
        amountPiasters: 50_000,
        description: 'Monthly fee',
      },
    });
    const payment = await recordPayment(workspace.id, admin.id, {
      unitId: unit.id,
      amountPiasters: 20_000,
      description: '',
    });

    const [first, second] = await listUnitBalanceDetails(workspace.id);

    expect(first.number).toBe('A-301');
    expect(first.balance).toBe(30_000);
    expect(first.representative?.name).toBe('admin');
    expect(first.residents.map((resident) => resident.name).sort()).toEqual(['admin', 'tenant']);
    expect(first.lastPaymentAt).toEqual(payment.createdAt);
    expect(second).toMatchObject({
      number: 'A-302',
      balance: 0,
      representative: null,
      lastPaymentAt: null,
    });
  });
});

describe('getCollectedInPeriod', () => {
  it('sums the payments recorded in the period as a positive amount', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnit(workspace.id, 'A-101');
    const pay = (amountPiasters: number, createdAt: Date) =>
      prisma.ledgerEntry.create({
        data: {
          workspaceId: workspace.id,
          unitId: unit.id,
          type: 'PAYMENT',
          amountPiasters: -amountPiasters,
          description: 'Payment',
          createdById: admin.id,
          createdAt,
        },
      });
    await pay(10_000, new Date('2026-10-05T10:00:00Z'));
    await pay(2_500, new Date('2026-10-20T10:00:00Z'));
    await pay(9_999, new Date('2026-09-30T10:00:00Z'));

    expect(await getCollectedInPeriod(workspace.id, '2026-10')).toEqual({
      collectedPiasters: 12_500,
      payments: 2,
    });
  });
});

describe('listPollSummaries', () => {
  it('tallies each poll and tells the representative whether they still have to vote', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnit(workspace.id, 'A-301');
    await prisma.unitResident.create({
      data: { unitId: unit.id, userId: admin.id, type: 'OWNER', isRepresentative: true },
    });
    const input = (question: string) => ({
      question,
      description: '',
      options: ['Yes', 'No'],
      closesAt: new Date('2026-11-15T00:00:00Z'),
    });
    const voted = await createPoll(workspace.id, admin.id, input('Paint the facade?'), NOW);
    await createPoll(workspace.id, admin.id, input('Solar panels?'), NOW);
    await castVote(workspace.id, admin.id, voted.id, unit.id, voted.options[0].id, NOW);

    const summaries = await listPollSummaries(workspace.id, admin.id, NOW);
    const byQuestion = new Map(summaries.map((poll) => [poll.question, poll]));

    expect(byQuestion.get('Paint the facade?')?.myVote).toBe('voted');
    expect(byQuestion.get('Paint the facade?')?.tally.totalVotes).toBe(1);
    expect(byQuestion.get('Solar panels?')?.myVote).toBe('needed');
    expect(byQuestion.get('Solar panels?')?.isOpen).toBe(true);
  });
});
