import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { isUniqueConstraintError } from '@/server/db-errors';
import { isPollOpen, myVoteStatus, tallyPoll } from '@/lib/polls';
import type { PollInput } from '@/lib/validators/poll';

export class PollError extends DomainError {}

const NOT_FOUND = 'Poll not found.';

export async function createPoll(
  workspaceId: string,
  createdById: string,
  input: PollInput,
  now = new Date(),
) {
  if (input.closesAt <= now) {
    throw new PollError('The closing time must be in the future.');
  }

  return prisma.poll.create({
    data: {
      workspaceId,
      createdById,
      question: input.question,
      description: input.description,
      closesAt: input.closesAt,
      options: {
        create: input.options.map((label, position) => ({ label, position })),
      },
    },
    include: { options: { orderBy: { position: 'asc' } } },
  });
}

export async function listPolls(workspaceId: string) {
  return prisma.poll.findMany({
    where: { workspaceId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { votes: true } } },
  });
}

export async function getPollResults(workspaceId: string, pollId: string, now = new Date()) {
  const [poll, units] = await Promise.all([
    prisma.poll.findFirst({
      where: { id: pollId, workspaceId },
      include: {
        createdBy: { select: { name: true } },
        options: { orderBy: { position: 'asc' }, select: { id: true, label: true } },
        votes: { select: { optionId: true, unitId: true, updatedAt: true } },
      },
    }),
    prisma.unit.findMany({
      where: { workspaceId },
      orderBy: [{ building: { createdAt: 'asc' } }, { number: 'asc' }],
      select: { id: true, number: true, building: { select: { name: true } } },
    }),
  ]);
  if (!poll) {
    return null;
  }

  return {
    poll,
    units,
    isOpen: isPollOpen(poll, now),
    tally: tallyPoll(poll.options, poll.votes, units.length),
    closedByName: poll.closedAt ? await findCloserName(workspaceId, poll.id) : null,
  };
}

async function findCloserName(workspaceId: string, pollId: string) {
  const entry = await prisma.auditLog.findFirst({
    where: { workspaceId, action: 'poll.closed', targetId: pollId },
    orderBy: { createdAt: 'desc' },
    select: { actor: { select: { name: true } } },
  });
  return entry?.actor?.name ?? null;
}

export async function listUnitRepresentatives(workspaceId: string, userId: string) {
  const residencies = await prisma.unitResident.findMany({
    where: { userId, endDate: null, isRepresentative: false, unit: { workspaceId } },
    select: {
      unit: {
        select: {
          number: true,
          residents: {
            where: { endDate: null, isRepresentative: true },
            select: { user: { select: { name: true } } },
          },
        },
      },
    },
  });
  return residencies.map(({ unit }) => ({
    unitNumber: unit.number,
    representativeName: unit.residents[0]?.user.name ?? null,
  }));
}

export async function listVotingUnits(workspaceId: string, userId: string) {
  const residencies = await prisma.unitResident.findMany({
    where: { userId, endDate: null, isRepresentative: true, unit: { workspaceId } },
    select: { unit: { select: { id: true, number: true, building: { select: { name: true } } } } },
  });
  return residencies.map((residency) => residency.unit);
}

export async function castVote(
  workspaceId: string,
  voterId: string,
  pollId: string,
  unitId: string,
  optionId: string,
  now = new Date(),
) {
  const poll = await prisma.poll.findFirst({
    where: { id: pollId, workspaceId },
    select: { closesAt: true, closedAt: true, options: { select: { id: true } } },
  });
  if (!poll) {
    throw new PollError(NOT_FOUND);
  }
  if (!isPollOpen(poll, now)) {
    throw new PollError('This poll is closed.');
  }
  if (!poll.options.some((option) => option.id === optionId)) {
    throw new PollError('Choose one of the options.');
  }

  const representative = await prisma.unitResident.findFirst({
    where: {
      unitId,
      userId: voterId,
      endDate: null,
      isRepresentative: true,
      unit: { workspaceId },
    },
    select: { id: true },
  });
  if (!representative) {
    throw new PollError('Only the representative of this unit can vote.');
  }

  try {
    return await prisma.vote.upsert({
      where: { pollId_unitId: { pollId, unitId } },
      create: { pollId, unitId, optionId, voterId },
      update: { optionId, voterId },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new PollError('This unit has just voted. Refresh to see the vote.');
    }
    throw error;
  }
}

export async function closePoll(workspaceId: string, pollId: string, now = new Date()) {
  const result = await prisma.poll.updateMany({
    where: { id: pollId, workspaceId, closedAt: null },
    data: { closedAt: now },
  });
  if (result.count === 0) {
    throw new PollError('Poll not found or already closed.');
  }
}

export async function countOpenPolls(workspaceId: string, now = new Date()) {
  return prisma.poll.count({ where: { workspaceId, closedAt: null, closesAt: { gt: now } } });
}

export async function listPollSummaries(workspaceId: string, userId: string, now = new Date()) {
  const [polls, eligibleUnits, votingUnits] = await Promise.all([
    prisma.poll.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { name: true } },
        options: { orderBy: { position: 'asc' }, select: { id: true, label: true } },
        votes: { select: { optionId: true, unitId: true } },
      },
    }),
    prisma.unit.count({ where: { workspaceId } }),
    listVotingUnits(workspaceId, userId),
  ]);
  const representedUnitIds = votingUnits.map((unit) => unit.id);

  return polls.map(({ votes, ...poll }) => {
    const isOpen = isPollOpen(poll, now);
    const votedUnitIds = new Set(votes.map((vote) => vote.unitId));
    return {
      ...poll,
      isOpen,
      tally: tallyPoll(poll.options, votes, eligibleUnits),
      myVote: myVoteStatus(isOpen, representedUnitIds, votedUnitIds),
    };
  });
}

export async function searchPolls(workspaceId: string, query: string, take: number) {
  return prisma.poll.findMany({
    where: { workspaceId, question: { contains: query, mode: 'insensitive' } },
    orderBy: { createdAt: 'desc' },
    take,
    select: { id: true, question: true, closesAt: true, closedAt: true },
  });
}

export async function pollExists(workspaceId: string, pollId: string) {
  return (await prisma.poll.count({ where: { id: pollId, workspaceId } })) > 0;
}
