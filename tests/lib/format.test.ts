import { describe, expect, it } from 'vitest';
import {
  formatCairoDate,
  formatCairoDateTime,
  formatCairoDayMonth,
  formatCairoDayMonthTime,
  formatCairoLongDate,
  formatCairoTime,
  formatPeriod,
  formatPeriodMonth,
  formatCairoSpreadsheetDateTime,
  greetingFor,
} from '@/lib/format';
import { formatAmount, formatEGP, formatPiasters } from '@/lib/money';
import { parseThemePreference } from '@/lib/theme';

const EVENING = new Date('2026-10-31T17:30:00Z');

describe('money formatting', () => {
  it('formats piasters with grouping and two decimals', () => {
    expect(formatAmount(125_000)).toBe('1,250.00');
    expect(formatAmount(5)).toBe('0.05');
    expect(formatAmount(0)).toBe('0.00');
    expect(formatAmount(-206_250)).toBe('-2,062.50');
  });

  it('puts the currency first for screens and last for emails', () => {
    expect(formatEGP(318_760)).toBe('EGP 3,187.60');
    expect(formatPiasters(318_760)).toBe('3,187.60 EGP');
  });
});

describe('Cairo date formatting', () => {
  it('formats every shape in Cairo time', () => {
    expect(formatCairoDateTime(EVENING)).toBe('31 Oct 2026, 7:30 PM');
    expect(formatCairoDate(EVENING)).toBe('31 Oct 2026');
    expect(formatCairoDayMonth(EVENING)).toBe('31 Oct');
    expect(formatCairoDayMonthTime(EVENING)).toBe('31 Oct, 7:30 PM');
    expect(formatCairoTime(EVENING)).toBe('7:30 PM');
    expect(formatCairoLongDate(EVENING)).toBe('Saturday, 31 Oct 2026');
  });

  it('uses the Cairo day, not the UTC day, near midnight', () => {
    expect(formatCairoDate(new Date('2026-10-31T23:30:00Z'))).toBe('1 Nov 2026');
  });

  it('names billing periods', () => {
    expect(formatPeriod('2026-11')).toBe('November 2026');
    expect(formatPeriodMonth('2026-01')).toBe('January');
  });

  it('greets by the time of day in Cairo', () => {
    expect(greetingFor(new Date('2026-10-31T06:00:00Z'))).toBe('Good morning');
    expect(greetingFor(new Date('2026-10-31T12:00:00Z'))).toBe('Good afternoon');
    expect(greetingFor(EVENING)).toBe('Good evening');
    expect(greetingFor(new Date('2026-10-31T22:30:00Z'))).toBe('Good morning');
  });
});

describe('parseThemePreference', () => {
  it('accepts known themes and falls back to system', () => {
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('neon')).toBe('light');
    expect(parseThemePreference(undefined)).toBe('light');
    expect(parseThemePreference('system')).toBe('system');
  });
});

describe('formatCairoSpreadsheetDateTime', () => {
  it('writes Cairo time in a form spreadsheets read as a date, in any language', () => {
    expect(formatCairoSpreadsheetDateTime(new Date('2026-11-14T14:16:00Z'))).toBe(
      '2026-11-14 16:16',
    );
    expect(formatCairoSpreadsheetDateTime(new Date('2026-01-01T22:05:00Z'))).toBe(
      '2026-01-02 00:05',
    );
  });
});
