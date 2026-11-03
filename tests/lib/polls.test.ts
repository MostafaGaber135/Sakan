import { describe, expect, it } from 'vitest';
import { isPollOpen, tallyPoll } from '@/lib/polls';

const options = [
  { id: 'yes', label: 'Yes' },
  { id: 'no', label: 'No' },
];

function votesFor(...optionIds: string[]) {
  return optionIds.map((optionId) => ({ optionId }));
}

describe('tallyPoll', () => {
  it('counts the votes of every option', () => {
    const tally = tallyPoll(options, votesFor('yes', 'yes', 'no'), 10);

    expect(tally.options.map((option) => option.votes)).toEqual([2, 1]);
    expect(tally.totalVotes).toBe(3);
  });

  it('names the option with the most votes as the winner', () => {
    expect(tallyPoll(options, votesFor('no', 'no', 'yes'), 10).winnerId).toBe('no');
  });

  it('has no winner on a tie', () => {
    expect(tallyPoll(options, votesFor('yes', 'no'), 10).winnerId).toBeNull();
  });

  it('has no winner when nobody voted', () => {
    const tally = tallyPoll(options, [], 10);

    expect(tally.winnerId).toBeNull();
    expect(tally.totalVotes).toBe(0);
  });

  it('needs more than half of all eligible units for a majority', () => {
    expect(tallyPoll(options, votesFor('yes', 'yes', 'yes'), 6).hasMajority).toBe(false);
    expect(tallyPoll(options, votesFor('yes', 'yes', 'yes', 'yes'), 6).hasMajority).toBe(true);
  });

  it('can have a winner without a majority', () => {
    const tally = tallyPoll(options, votesFor('yes', 'yes', 'yes', 'no', 'no'), 10);

    expect(tally.winnerId).toBe('yes');
    expect(tally.hasMajority).toBe(false);
  });

  it('ignores votes for options that are not in the poll', () => {
    const tally = tallyPoll(options, votesFor('yes', 'maybe'), 10);

    expect(tally.totalVotes).toBe(1);
  });
});

describe('isPollOpen', () => {
  const closesAt = new Date('2026-11-10T18:00:00Z');

  it('is open before the closing time', () => {
    expect(isPollOpen({ closesAt, closedAt: null }, new Date('2026-11-10T17:59:59Z'))).toBe(true);
  });

  it('is closed at the closing time', () => {
    expect(isPollOpen({ closesAt, closedAt: null }, closesAt)).toBe(false);
  });

  it('is closed when an admin closed it early', () => {
    const closedAt = new Date('2026-11-05T12:00:00Z');

    expect(isPollOpen({ closesAt, closedAt }, new Date('2026-11-06T12:00:00Z'))).toBe(false);
  });
});
