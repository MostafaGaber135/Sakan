import { cairoYearMonth, startOfCairoDay } from '@/lib/dates';

const MONEY_PATTERN = /^(\d{1,7})(?:\.(\d{1,2}))?$/;
const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const PIASTERS_PER_POUND = 100;
const PIASTER_DIGITS = 2;

export type FeePlanInput = {
  method: 'FIXED' | 'BY_AREA';
  amountPiasters: number;
};

export function calculateMonthlyFee(plan: FeePlanInput, unit: { areaSqm: number }) {
  if (plan.method === 'FIXED') {
    return plan.amountPiasters;
  }
  return plan.amountPiasters * unit.areaSqm;
}

export function parseEgpToPiasters(input: string): number | null {
  const match = MONEY_PATTERN.exec(input.trim());
  if (!match) {
    return null;
  }

  const pounds = Number(match[1]);
  const piasters = Number((match[2] ?? '').padEnd(PIASTER_DIGITS, '0'));
  return pounds * PIASTERS_PER_POUND + piasters;
}

export function formatAmount(piasters: number) {
  const sign = piasters < 0 ? '-' : '';
  const absolute = Math.abs(piasters);
  const pounds = Math.floor(absolute / PIASTERS_PER_POUND).toLocaleString('en-US');
  const rest = String(absolute % PIASTERS_PER_POUND).padStart(PIASTER_DIGITS, '0');
  return `${sign}${pounds}.${rest}`;
}

export function formatPiasters(piasters: number) {
  return `${formatAmount(piasters)} EGP`;
}

export function formatEGP(piasters: number) {
  return `EGP ${formatAmount(piasters)}`;
}

export function toAmountInput(piasters: number) {
  const pounds = Math.floor(piasters / PIASTERS_PER_POUND);
  const rest = String(piasters % PIASTERS_PER_POUND).padStart(PIASTER_DIGITS, '0');
  return `${pounds}.${rest}`;
}

export function isValidPeriod(period: string) {
  return PERIOD_PATTERN.test(period);
}

export function periodOf(date: Date) {
  const { year, month } = cairoYearMonth(date);
  return `${year}-${month}`;
}

export function splitAmount(totalPiasters: number, weights: number[]) {
  if (!Number.isInteger(totalPiasters) || totalPiasters <= 0) {
    throw new Error('The total must be a positive number of piasters.');
  }
  if (weights.some((weight) => !Number.isInteger(weight) || weight < 0)) {
    throw new Error('Weights must be whole numbers that are zero or more.');
  }

  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalWeight === 0) {
    throw new Error('At least one weight must be more than zero.');
  }

  const remainders = weights.map((weight) => (totalPiasters * weight) % totalWeight);
  const shares = weights.map(
    (weight, index) => (totalPiasters * weight - remainders[index]) / totalWeight,
  );

  let leftover = totalPiasters - shares.reduce((sum, share) => sum + share, 0);
  const byLargestRemainder = remainders
    .map((remainder, index) => ({ remainder, index }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  for (const { index } of byLargestRemainder) {
    if (leftover === 0) {
      break;
    }
    shares[index] += 1;
    leftover -= 1;
  }

  return shares;
}

export function periodRange(period: string) {
  if (!isValidPeriod(period)) {
    throw new Error('The period must look like 2026-11.');
  }

  const [year, month] = period.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { start, end };
}

/**
 * The instants a month covers in Cairo: from the first moment of the 1st to the first moment of
 * the next month, with each end in whatever offset (winter or summer time) applies then. Use it to
 * match timestamps such as payments; periodRange is for calendar dates stored at UTC midnight.
 */
export function cairoPeriodRange(period: string) {
  const { start } = periodRange(period);
  const next = shiftPeriod(period, 1);
  return {
    start: startOfCairoDay(`${start.toISOString().slice(0, 7)}-01`),
    end: startOfCairoDay(`${next}-01`),
  };
}

export function shiftPeriod(period: string, months: number) {
  const { start } = periodRange(period);
  const shifted = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1));
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${month}`;
}
