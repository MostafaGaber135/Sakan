// Validates the new poll form (one option per line, closing time in Cairo time) and the vote form.
// The parsed `closesAt` is already a UTC `Date`.
import { z } from 'zod';
import { fromCairoLocalTime } from '@/lib/dates';

export const pollSchema = z.object({
  question: z.string().trim().min(5, 'Write the question.').max(200),
  description: z.string().trim().max(2000).default(''),
  options: z
    .string()
    .transform((text) =>
      text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.string().max(100, 'Each option must be 100 characters or less.'))
        .min(2, 'Write at least two options, one per line.')
        .max(10, 'A poll can have up to 10 options.')
        .refine(
          (options) =>
            new Set(options.map((option) => option.toLowerCase())).size === options.length,
          'Every option must be different.',
        ),
    ),
  closesAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose when the poll closes.')
    .transform(fromCairoLocalTime),
});

export type PollInput = z.infer<typeof pollSchema>;

export const voteSchema = z.object({
  unitId: z.string().min(1, 'Choose a unit.'),
  optionId: z.string().min(1, 'Choose an option.'),
});
