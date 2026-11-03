// Poll timing and vote counting, where each unit has one vote.
// Use `isPollOpen` before accepting a vote and `tallyPoll` to show results and the majority.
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

// For a representative: "needed" while any of their units has not voted in an open poll,
// "voted" once all of them have. Everyone else has no status.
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
