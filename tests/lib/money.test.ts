import { describe, expect, it } from 'vitest';
import {
  calculateMonthlyFee,
  formatPiasters,
  isValidPeriod,
  parseEgpToPiasters,
  periodOf,
  toAmountInput,
  splitAmount,
  periodRange,
  shiftPeriod,
} from '@/lib/money';

describe('calculateMonthlyFee', () => {
  it('charges every unit the same amount on a fixed plan', () => {
    const plan = { method: 'FIXED' as const, amountPiasters: 35000 };

    expect(calculateMonthlyFee(plan, { areaSqm: 80 })).toBe(35000);
    expect(calculateMonthlyFee(plan, { areaSqm: 200 })).toBe(35000);
  });

  it('multiplies the rate by the area on an area plan', () => {
    const plan = { method: 'BY_AREA' as const, amountPiasters: 500 };

    expect(calculateMonthlyFee(plan, { areaSqm: 120 })).toBe(60000);
  });
});

describe('parseEgpToPiasters', () => {
  it.each([
    ['350', 35000],
    ['350.5', 35050],
    ['350.05', 35005],
    ['1.15', 115],
    [' 12.30 ', 1230],
    ['0.99', 99],
  ])('parses "%s" as %i piasters', (input, expected) => {
    expect(parseEgpToPiasters(input)).toBe(expected);
  });

  it.each(['', '-5', '1.234', 'abc', '1,000', '12345678', '.5'])('rejects "%s"', (input) => {
    expect(parseEgpToPiasters(input)).toBeNull();
  });
});

describe('formatPiasters', () => {
  it.each([
    [35000, '350.00 EGP'],
    [35005, '350.05 EGP'],
    [0, '0.00 EGP'],
    [-1500, '-15.00 EGP'],
    [123456789, '1,234,567.89 EGP'],
  ])('formats %i as "%s"', (piasters, expected) => {
    expect(formatPiasters(piasters)).toBe(expected);
  });
});

describe('toAmountInput', () => {
  it.each([
    [35000, '350.00'],
    [35005, '350.05'],
    [99, '0.99'],
  ])('turns %i into "%s"', (piasters, expected) => {
    expect(toAmountInput(piasters)).toBe(expected);
  });
});

describe('isValidPeriod', () => {
  it.each([
    ['2026-11', true],
    ['2026-01', true],
    ['2026-13', false],
    ['2026-00', false],
    ['2026-1', false],
  ])('treats "%s" as valid: %s', (period, expected) => {
    expect(isValidPeriod(period)).toBe(expected);
  });
});

describe('periodOf', () => {
  it('uses Cairo time at the start of a month', () => {
    const justAfterMidnightInCairo = new Date('2026-10-31T22:30:00Z');

    expect(periodOf(justAfterMidnightInCairo)).toBe('2026-11');
  });

  it('returns the month in the middle of it', () => {
    expect(periodOf(new Date('2026-11-15T12:00:00Z'))).toBe('2026-11');
  });
});

describe('splitAmount', () => {
  it('splits evenly when it divides exactly', () => {
    expect(splitAmount(30000, [1, 1, 1])).toEqual([10000, 10000, 10000]);
  });

  it('gives the leftover piaster to the first unit when the remainders are equal', () => {
    expect(splitAmount(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });

  it('gives the leftover to the largest remainder', () => {
    expect(splitAmount(1000, [1, 2, 3])).toEqual([167, 333, 500]);
  });

  it('splits by area', () => {
    expect(splitAmount(60000, [100, 200])).toEqual([20000, 40000]);
  });

  it('gives nothing to a unit with zero weight', () => {
    expect(splitAmount(100, [0, 1])).toEqual([0, 100]);
  });

  it.each([
    [100, [1, 1, 1]],
    [1, [1, 1, 1]],
    [300000, [120, 95, 150, 80]],
    [99999, [3, 1, 4, 1, 5, 9, 2, 6]],
    [7, [5, 5]],
  ])('never loses or adds a piaster when splitting %i', (total, weights) => {
    const shares = splitAmount(total, weights);

    expect(shares.reduce((sum, share) => sum + share, 0)).toBe(total);
    expect(shares.every((share) => Number.isInteger(share))).toBe(true);
  });

  it('refuses when every weight is zero', () => {
    expect(() => splitAmount(100, [0, 0])).toThrow('At least one weight must be more than zero.');
  });

  it('refuses a total that is not a positive whole number', () => {
    expect(() => splitAmount(10.5, [1])).toThrow(
      'The total must be a positive number of piasters.',
    );
  });
});

describe('periodRange', () => {
  it('returns the first day of the month and the first day of the next one', () => {
    const { start, end } = periodRange('2026-11');

    expect(start.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('moves to the next year after December', () => {
    expect(periodRange('2026-12').end.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('shiftPeriod', () => {
  it.each([
    ['2026-11', 1, '2026-12'],
    ['2026-12', 1, '2027-01'],
    ['2026-01', -1, '2025-12'],
  ])('moves %s by %i month to %s', (period, months, expected) => {
    expect(shiftPeriod(period, months)).toBe(expected);
  });
});
