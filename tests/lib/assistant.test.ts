import { describe, expect, it } from 'vitest';
import {
  ASSISTANT_MAX_ANSWER_LENGTH,
  ASSISTANT_MAX_QUESTION_LENGTH,
  ASSISTANT_MAX_TURNS,
  assistantRequestSchema,
  splitEventLines,
  turnsForQuestion,
  type AssistantTurn,
} from '@/lib/assistant';

function exchanges(count: number): AssistantTurn[] {
  return Array.from({ length: count }, (_, index) => [
    { role: 'user' as const, text: `question ${index}` },
    { role: 'assistant' as const, text: `answer ${index}` },
  ]).flat();
}

describe('assistantRequestSchema', () => {
  it('accepts alternating turns that end with a question', () => {
    const turns = turnsForQuestion(exchanges(2), 'and now?');

    expect(assistantRequestSchema.safeParse({ turns }).success).toBe(true);
  });

  it.each([
    ['ends with an answer', exchanges(1)],
    [
      'starts with an answer',
      [
        { role: 'assistant', text: 'hi' },
        { role: 'user', text: 'hi' },
      ],
    ],
    [
      'repeats a role',
      [
        { role: 'user', text: 'a' },
        { role: 'user', text: 'b' },
      ],
    ],
    ['is empty', []],
    ['has a blank question', [{ role: 'user', text: '   ' }]],
    [
      'has a question that is too long',
      [{ role: 'user', text: 'x'.repeat(ASSISTANT_MAX_QUESTION_LENGTH + 1) }],
    ],
    ['is too long', [...exchanges(ASSISTANT_MAX_TURNS / 2), { role: 'user', text: 'one more' }]],
  ])('refuses a conversation that %s', (_name, turns) => {
    expect(assistantRequestSchema.safeParse({ turns }).success).toBe(false);
  });
});

describe('turnsForQuestion', () => {
  it('keeps the latest whole exchanges, so it still starts with a question', () => {
    const turns = turnsForQuestion(exchanges(15), 'latest');

    expect(turns).toHaveLength(ASSISTANT_MAX_TURNS - 1);
    expect(turns[0]).toEqual({ role: 'user', text: 'question 6' });
    expect(turns.at(-1)).toEqual({ role: 'user', text: 'latest' });
    expect(assistantRequestSchema.safeParse({ turns }).success).toBe(true);
  });

  it('clips a long answer so the next question is still accepted', () => {
    const long = [
      { role: 'user' as const, text: 'tell me everything' },
      { role: 'assistant' as const, text: 'y'.repeat(ASSISTANT_MAX_ANSWER_LENGTH + 50) },
    ];

    const turns = turnsForQuestion(long, 'thanks');

    expect(turns[1].text).toHaveLength(ASSISTANT_MAX_ANSWER_LENGTH);
    expect(assistantRequestSchema.safeParse({ turns }).success).toBe(true);
  });
});

describe('splitEventLines', () => {
  it('skips the blank padding line the answer opens with', () => {
    const { events } = splitEventLines(`${' '.repeat(2048)}\n{"type":"lookup"}\n`);

    expect(events).toEqual([{ type: 'lookup' }]);
  });

  it('returns whole lines and keeps the unfinished tail', () => {
    const { events, rest } = splitEventLines(
      '{"type":"text","text":"Hi"}\n{"type":"lookup"}\n{"type":"do',
    );

    expect(events).toEqual([{ type: 'text', text: 'Hi' }, { type: 'lookup' }]);
    expect(rest).toBe('{"type":"do');
  });

  it('skips blank lines', () => {
    expect(splitEventLines('\n\n').events).toEqual([]);
  });
});
