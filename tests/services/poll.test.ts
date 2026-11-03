import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  castVote,
  closePoll,
  createPoll,
  getPollResults,
  listUnitRepresentatives,
  listVotingUnits,
} from '@/server/services/poll';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

const NOW = new Date('2026-11-01T10:00:00Z');
const CLOSES_AT = new Date('2026-11-10T16:00:00Z');
const AFTER_CLOSING = new Date('2026-11-10T16:00:01Z');

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  const [unitA, unitB, unitC] = await Promise.all(
    ['101', '102', '103'].map((number) =>
      prisma.unit.create({
        data: {
          workspaceId: workspace.id,
          buildingId: building.id,
          number,
          floor: 1,
          areaSqm: 100,
        },
      }),
    ),
  );

  const { user: repA } = await addMember(workspace.id, 'rep-a@test.com');
  const { user: repB } = await addMember(workspace.id, 'rep-b@test.com');
  const { user: housemate } = await addMember(workspace.id, 'housemate@test.com');
  await prisma.unitResident.createMany({
    data: [
      { unitId: unitA.id, userId: repA.id, type: 'OWNER', isRepresentative: true },
      { unitId: unitA.id, userId: housemate.id, type: 'OWNER' },
      { unitId: unitB.id, userId: repB.id, type: 'TENANT', isRepresentative: true },
    ],
  });

  const poll = await createPoll(
    workspace.id,
    admin.id,
    {
      question: 'Should we paint the building?',
      description: '',
      options: ['Yes', 'No'],
      closesAt: CLOSES_AT,
    },
    NOW,
  );
  const [yes, no] = poll.options;

  return { workspace, admin, unitA, unitB, unitC, repA, repB, housemate, poll, yes, no };
}

describe('createPoll', () => {
  it('keeps the options in the order they were written', async () => {
    const { poll } = await setup();

    expect(poll.options.map((option) => option.label)).toEqual(['Yes', 'No']);
  });

  it('refuses a closing time in the past', async () => {
    const { workspace, admin } = await setup();

    await expect(
      createPoll(
        workspace.id,
        admin.id,
        { question: 'Too late?', description: '', options: ['A', 'B'], closesAt: NOW },
        NOW,
      ),
    ).rejects.toThrow('The closing time must be in the future.');
  });
});

describe('castVote', () => {
  it('counts the vote of a unit representative', async () => {
    const { workspace, repA, unitA, poll, yes } = await setup();

    await castVote(workspace.id, repA.id, poll.id, unitA.id, yes.id, NOW);

    const results = await getPollResults(workspace.id, poll.id, NOW);
    expect(results?.tally.options.map((option) => option.votes)).toEqual([1, 0]);
  });

  it('refuses a resident who is not the representative', async () => {
    const { workspace, housemate, unitA, poll, yes } = await setup();

    await expect(
      castVote(workspace.id, housemate.id, poll.id, unitA.id, yes.id, NOW),
    ).rejects.toThrow('Only the representative of this unit can vote.');
  });

  it('refuses a representative voting for a unit they do not represent', async () => {
    const { workspace, repA, unitB, poll, yes } = await setup();

    await expect(castVote(workspace.id, repA.id, poll.id, unitB.id, yes.id, NOW)).rejects.toThrow(
      'Only the representative of this unit can vote.',
    );
  });

  it('changes the vote instead of adding a second one', async () => {
    const { workspace, repA, unitA, poll, yes, no } = await setup();
    await castVote(workspace.id, repA.id, poll.id, unitA.id, yes.id, NOW);

    await castVote(workspace.id, repA.id, poll.id, unitA.id, no.id, NOW);

    const results = await getPollResults(workspace.id, poll.id, NOW);
    expect(results?.tally.options.map((option) => option.votes)).toEqual([0, 1]);
  });

  it('keeps one vote per unit when the same unit votes twice at once', async () => {
    const { workspace, repA, unitA, poll, yes, no } = await setup();

    await Promise.allSettled([
      castVote(workspace.id, repA.id, poll.id, unitA.id, yes.id, NOW),
      castVote(workspace.id, repA.id, poll.id, unitA.id, no.id, NOW),
    ]);

    expect(await prisma.vote.count({ where: { pollId: poll.id } })).toBe(1);
  });

  it('refuses a vote after the closing time', async () => {
    const { workspace, repA, unitA, poll, yes } = await setup();

    await expect(
      castVote(workspace.id, repA.id, poll.id, unitA.id, yes.id, AFTER_CLOSING),
    ).rejects.toThrow('This poll is closed.');
  });

  it('refuses a vote after an admin closed the poll early', async () => {
    const { workspace, repA, unitA, poll, yes } = await setup();
    await closePoll(workspace.id, poll.id, NOW);

    await expect(castVote(workspace.id, repA.id, poll.id, unitA.id, yes.id, NOW)).rejects.toThrow(
      'This poll is closed.',
    );
  });

  it('refuses an option that belongs to another poll', async () => {
    const { workspace, admin, repA, unitA, poll } = await setup();
    const other = await createPoll(
      workspace.id,
      admin.id,
      { question: 'Another question?', description: '', options: ['A', 'B'], closesAt: CLOSES_AT },
      NOW,
    );

    await expect(
      castVote(workspace.id, repA.id, poll.id, unitA.id, other.options[0].id, NOW),
    ).rejects.toThrow('Choose one of the options.');
  });

  it('refuses a poll from another workspace', async () => {
    const { repA, unitA, poll, yes } = await setup();
    const other = await createWorkspaceWithAdmin('other@test.com');

    await expect(
      castVote(other.workspace.id, repA.id, poll.id, unitA.id, yes.id, NOW),
    ).rejects.toThrow('Poll not found.');
  });
});

describe('getPollResults', () => {
  it('counts the majority against every unit in the workspace', async () => {
    const { workspace, repA, repB, unitA, unitB, poll, yes } = await setup();
    await castVote(workspace.id, repA.id, poll.id, unitA.id, yes.id, NOW);
    await castVote(workspace.id, repB.id, poll.id, unitB.id, yes.id, NOW);

    const results = await getPollResults(workspace.id, poll.id, NOW);

    expect(results?.tally.eligibleUnits).toBe(3);
    expect(results?.tally.winnerId).toBe(yes.id);
    expect(results?.tally.hasMajority).toBe(true);
    expect(results?.isOpen).toBe(true);
  });
});

describe('listVotingUnits', () => {
  it('returns only the units the member represents', async () => {
    const { workspace, repA, housemate, unitA } = await setup();

    expect((await listVotingUnits(workspace.id, repA.id)).map((unit) => unit.id)).toEqual([
      unitA.id,
    ]);
    expect(await listVotingUnits(workspace.id, housemate.id)).toEqual([]);
  });
});

describe('getPollResults details', () => {
  it('lists every unit and names who closed the poll early', async () => {
    const { workspace, admin, poll } = await setup();
    await closePoll(workspace.id, poll.id, NOW);
    await prisma.auditLog.create({
      data: {
        workspaceId: workspace.id,
        actorId: admin.id,
        action: 'poll.closed',
        targetId: poll.id,
      },
    });

    const results = await getPollResults(workspace.id, poll.id, NOW);

    expect(results?.units.map((unit) => unit.number)).toEqual(['101', '102', '103']);
    expect(results?.closedByName).toBe(admin.name);
    expect(results?.isOpen).toBe(false);
  });
});

describe('listUnitRepresentatives', () => {
  it('names who votes for the units a member lives in without representing', async () => {
    const { workspace, repA, housemate } = await setup();

    expect(await listUnitRepresentatives(workspace.id, housemate.id)).toEqual([
      { unitNumber: '101', representativeName: repA.name },
    ]);
    expect(await listUnitRepresentatives(workspace.id, repA.id)).toEqual([]);
  });
});
