import { toCairoLocalInput } from '@/lib/dates';
import { MS_PER_DAY } from '@/lib/time';

type PollOptionInput = {
  id: string;
  label: string;
};

type PollTiming = {
  closesAt: Date;
  closedAt: Date | null;
};

export function isPollOpen(poll: PollTiming, now: Date) {
  return poll.closedAt === null && now < poll.closesAt;
}

export function tallyPoll(
  options: PollOptionInput[],
  votes: { optionId: string }[],
  eligibleUnits: number,
) {
  const counts = new Map(options.map((option) => [option.id, 0]));
  for (const vote of votes) {
    const current = counts.get(vote.optionId);
    if (current !== undefined) {
      counts.set(vote.optionId, current + 1);
    }
  }

  const results = options.map((option) => ({ ...option, votes: counts.get(option.id) ?? 0 }));
  const totalVotes = results.reduce((sum, option) => sum + option.votes, 0);
  const topVotes = Math.max(0, ...results.map((option) => option.votes));
  const leaders = results.filter((option) => option.votes === topVotes && topVotes > 0);

  const winnerId = leaders.length === 1 ? leaders[0].id : null;
  const hasMajority = winnerId !== null && topVotes * 2 > eligibleUnits;

  return { options: results, totalVotes, eligibleUnits, winnerId, hasMajority };
}

export type MyVoteStatus = 'needed' | 'voted' | null;

export function myVoteStatus(
  isOpen: boolean,
  representedUnitIds: string[],
  votedUnitIds: Set<string>,
): MyVoteStatus {
  if (representedUnitIds.length === 0) {
    return null;
  }
  const allVoted = representedUnitIds.every((unitId) => votedUnitIds.has(unitId));
  if (allVoted) {
    return 'voted';
  }
  return isOpen ? 'needed' : null;
}

export type PollTally = ReturnType<typeof tallyPoll>;
export type PollOutcomeKind = 'majority' | 'plurality' | 'tie' | 'none';

export function majorityThreshold(eligibleUnits: number) {
  return Math.floor(eligibleUnits / 2) + 1;
}

export function pollOutcome(tally: PollTally) {
  const topVotes = Math.max(0, ...tally.options.map((option) => option.votes));
  const leaders = tally.options.filter((option) => topVotes > 0 && option.votes === topVotes);
  const leader = leaders.length === 1 ? leaders[0] : null;
  let kind: PollOutcomeKind = 'none';
  if (leaders.length > 1) {
    kind = 'tie';
  } else if (leader) {
    kind = tally.hasMajority ? 'majority' : 'plurality';
  }
  return {
    kind,
    leader,
    leaders,
    topVotes,
    unitsShort: Math.max(majorityThreshold(tally.eligibleUnits) - topVotes, 0),
  };
}

export function closedEarly(poll: PollTiming) {
  return poll.closedAt !== null && poll.closedAt < poll.closesAt;
}

export function closingTime(poll: PollTiming) {
  return poll.closedAt && poll.closedAt < poll.closesAt ? poll.closedAt : poll.closesAt;
}

const DEFAULT_POLL_DAYS = 7;
const DEFAULT_CLOSING_TIME = '23:30';

export function defaultClosingInput(now: Date) {
  const inAWeek = new Date(now.getTime() + DEFAULT_POLL_DAYS * MS_PER_DAY);
  return `${toCairoLocalInput(inAWeek).slice(0, 'YYYY-MM-DD'.length)}T${DEFAULT_CLOSING_TIME}`;
}
