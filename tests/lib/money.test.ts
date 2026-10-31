import { describe, expect, it } from 'vitest';
import {
  calculateMonthlyFee,
  formatPiasters,
  isValidPeriod,
  parseEgpToPiasters,
  periodOf,
  toAmountInput,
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