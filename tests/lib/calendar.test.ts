import { describe, expect, it } from 'vitest';
import {
  compareDays,
  formatDayLabel,
  formatTimeLabel,
  isSameDay,
  monthGrid,
  parseIsoDate,
  shiftMonth,
  timeSlots,
  toIsoDate,
} from '@/lib/calendar';
import { cairoToday } from '@/lib/dates';

describe('monthGrid', () => {
  it('starts on the Saturday on or before the 1st and shows six weeks', () => {
    // 1 Nov 2026 is a Sunday, so the grid opens on Saturday 31 Oct.
    const grid = monthGrid(2026, 11);

    expect(grid).toHaveLength(42);
    expect(grid[0]).toEqual({ year: 2026, month: 10, day: 31, inMonth: false });
    expect(grid[1]).toEqual({ year: 2026, month: 11, day: 1, inMonth: true });
    expect(grid.filter((day) => day.inMonth)).toHaveLength(30);
  });

  it('starts on the 1st itself when the month begins on a Saturday', () => {
    // 1 Aug 2026 is a Saturday.
    expect(monthGrid(2026, 8)[0]).toEqual({ year: 2026, month: 8, day: 1, inMonth: true });
  });
});

describe('shiftMonth', () => {
  it('crosses year boundaries both ways', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
});

describe('ISO dates', () => {
  it('round-trips a day', () => {
    const day = { year: 2026, month: 11, day: 5 };

    expect(toIsoDate(day)).toBe('2026-11-05');
    expect(parseIsoDate('2026-11-05')).toEqual(day);
  });

  it('rejects text that is not a date', () => {
    expect(parseIsoDate('5/11/2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('compares and matches days', () => {
    const earlier = { year: 2026, month: 10, day: 31 };
    const later = { year: 2026, month: 11, day: 1 };

    expect(compareDays(earlier, later)).toBeLessThan(0);
    expect(isSameDay(earlier, { ...earlier })).toBe(true);
    expect(isSameDay(earlier, null)).toBe(false);
  });

  it('labels a day the way the boards show it', () => {
    expect(formatDayLabel({ year: 2026, month: 11, day: 15 })).toBe('15 Nov 2026');
  });
});

describe('cairoToday', () => {
  it('returns the Cairo calendar day, which can be ahead of UTC', () => {
    expect(cairoToday(new Date('2026-10-31T23:30:00Z'))).toEqual({
      year: 2026,
      month: 11,
      day: 1,
    });
    expect(cairoToday(new Date('2026-10-31T10:00:00Z'))).toEqual({
      year: 2026,
      month: 10,
      day: 31,
    });
  });
});

describe('time slots', () => {
  it('lists every step of the day', () => {
    const slots = timeSlots(30);

    expect(slots).toHaveLength(48);
    expect(slots[0]).toBe('00:00');
    expect(slots.at(-1)).toBe('23:30');
  });

  it('labels times on a 12-hour clock', () => {
    expect(formatTimeLabel('00:00')).toBe('12:00 AM');
    expect(formatTimeLabel('12:30')).toBe('12:30 PM');
    expect(formatTimeLabel('23:59')).toBe('11:59 PM');
  });
});
