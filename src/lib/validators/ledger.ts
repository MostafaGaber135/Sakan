import { z } from 'zod';
import { parseEgpToPiasters } from '@/lib/money';

const amountField = z.string().transform((value, context) => {
  const piasters = parseEgpToPiasters(value);
  if (piasters === null || piasters === 0) {
    context.addIssue({ code: 'custom', message: 'Enter an amount like 350 or 350.50.' });
    return z.NEVER;
  }
  return piasters;
});

export const feePlanSchema = z.object({
  method: z.enum(['FIXED', 'BY_AREA']),
  amount: amountField,
});

export const paymentSchema = z.object({
  unitId: z.string().min(1, 'Choose a unit.'),
  amount: amountField,
  description: z.string().trim().max(200).default(''),
});

export const expenseSchema = z.object({
  category: z.enum([
    'ELECTRICITY',
    'WATER',
    'GAS',
    'CLEANING',
    'SALARIES',
    'ELEVATOR',
    'MAINTENANCE',
    'OTHER',
  ]),
  amount: amountField,
  description: z.string().trim().min(1, 'Describe the expense.').max(200),
  spentOn: z.iso.date('Choose a date.'),
  splitMethod: z
    .enum(['NONE', 'EQUAL', 'BY_AREA', 'BY_OCCUPANTS'])
    .transform((value) => (value === 'NONE' ? null : value)),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;

/** Why a payment or expense is being cancelled; it stays on the record next to it. */
export const voidSchema = z.object({
  reason: z.string().trim().min(1, 'Say why it is being cancelled.').max(200),
});
