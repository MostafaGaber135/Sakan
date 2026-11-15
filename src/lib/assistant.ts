import { z } from 'zod';

/** How much of the conversation the browser sends back with each question. */
export const ASSISTANT_MAX_TURNS = 20;
export const ASSISTANT_MAX_QUESTION_LENGTH = 2000;
export const ASSISTANT_MAX_ANSWER_LENGTH = 8000;

const questionSchema = z.object({
  role: z.literal('user'),
  text: z.string().trim().min(1).max(ASSISTANT_MAX_QUESTION_LENGTH),
});
const answerSchema = z.object({
  role: z.literal('assistant'),
  text: z.string().trim().min(1).max(ASSISTANT_MAX_ANSWER_LENGTH),
});

/** The conversation so far; it alternates and ends with the person's new question. */
export const assistantRequestSchema = z.object({
  turns: z
    .array(z.discriminatedUnion('role', [questionSchema, answerSchema]))
    .min(1)
    .max(ASSISTANT_MAX_TURNS)
    // Alternating from a question with an odd count means it also ends with a question.
    .refine(
      (turns) =>
        turns.length % 2 === 1 &&
        turns.every((turn, index) => turn.role === (index % 2 === 0 ? 'user' : 'assistant')),
    ),
});

export type AssistantTurn = { role: 'user' | 'assistant'; text: string };

/**
 * The turns to send with a new question: the latest answered exchanges that fit, with answers
 * clipped to the limit, then the question.
 */
export function turnsForQuestion(answered: AssistantTurn[], question: string): AssistantTurn[] {
  // An even count keeps whole exchanges, so the kept turns still start with a question.
  const kept = answered.slice(-(ASSISTANT_MAX_TURNS - 2));
  return [
    ...kept.map((turn) =>
      turn.role === 'assistant'
        ? { ...turn, text: turn.text.slice(0, ASSISTANT_MAX_ANSWER_LENGTH) }
        : turn,
    ),
    { role: 'user', text: question },
  ];
}

export type AssistantFailure = 'refused' | 'too-long' | 'busy' | 'failed';

/** One line of the streamed reply; the route sends them as newline-separated JSON. */
export type AssistantEvent =
  | { type: 'text'; text: string }
  | { type: 'lookup' }
  | { type: 'writing' }
  | { type: 'done'; truncated: boolean }
  | { type: 'error'; reason: AssistantFailure };

/** Splits a streamed body into complete JSON lines, keeping any unfinished tail for the next chunk. */
export function splitEventLines(buffer: string) {
  const lines = buffer.split('\n');
  const rest = lines.pop() ?? '';
  const events = lines
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as AssistantEvent);
  return { events, rest };
}
