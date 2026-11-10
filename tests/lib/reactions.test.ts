import { describe, expect, it } from 'vitest';
import {
  insertAtCursor,
  isReactionEmoji,
  summarizeReactions,
  toggleInSummary,
  type ReactionRow,
} from '@/lib/reactions';

const rows: ReactionRow[] = [
  { emoji: '❤️', userId: 'nour', userName: 'Nour' },
  { emoji: '👍', userId: 'ahmed', userName: 'Ahmed' },
  { emoji: '👍', userId: 'laila', userName: 'Laila' },
];

describe('isReactionEmoji', () => {
  it('accepts only the offered reactions', () => {
    expect(isReactionEmoji('👍')).toBe(true);
    expect(isReactionEmoji('🍕')).toBe(false);
    expect(isReactionEmoji('<script>')).toBe(false);
  });
});

describe('summarizeReactions', () => {
  it('groups by emoji in display order and marks the viewer', () => {
    expect(summarizeReactions(rows, 'laila')).toEqual([
      { emoji: '👍', count: 2, mine: true, names: ['Ahmed', 'Laila'] },
      { emoji: '❤️', count: 1, mine: false, names: ['Nour'] },
    ]);
  });

  it('is empty without reactions', () => {
    expect(summarizeReactions([], 'laila')).toEqual([]);
  });
});

describe('toggleInSummary', () => {
  const summary = summarizeReactions(rows, 'laila');

  it('removes the viewer from an emoji they had picked', () => {
    expect(toggleInSummary(summary, '👍', 'Laila')[0]).toEqual({
      emoji: '👍',
      count: 1,
      mine: false,
      names: ['Ahmed'],
    });
  });

  it('drops an emoji when the viewer was its only reaction', () => {
    const mineOnly = summarizeReactions(
      [{ emoji: '😂', userId: 'laila', userName: 'Laila' }],
      'laila',
    );
    expect(toggleInSummary(mineOnly, '😂', 'Laila')).toEqual([]);
  });

  it('adds a new emoji in display order', () => {
    expect(toggleInSummary(summary, '😂', 'Laila').map((item) => item.emoji)).toEqual([
      '👍',
      '❤️',
      '😂',
    ]);
  });
});

describe('insertAtCursor', () => {
  it('inserts at the cursor and moves the cursor after the emoji', () => {
    expect(insertAtCursor('Fixed it', 5, 5, '🎉')).toEqual({ text: 'Fixed🎉 it', caret: 7 });
  });

  it('replaces a selection', () => {
    expect(insertAtCursor('Good job', 5, 8, '👍')).toEqual({ text: 'Good 👍', caret: 7 });
  });
});
