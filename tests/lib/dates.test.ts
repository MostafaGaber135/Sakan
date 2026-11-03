import { describe, expect, it } from 'vitest';
import { fromCairoLocalTime, toCairoLocalInput } from '@/lib/dates';

describe('fromCairoLocalTime', () => {
  it('uses UTC+2 in winter', () => {
    expect(fromCairoLocalTime('2026-11-10T18:00').toISOString()).toBe('2026-11-10T16:00:00.000Z');
  });

  it('uses UTC+3 in summer', () => {
    expect(fromCairoLocalTime('2026-07-10T18:00').toISOString()).toBe('2026-07-10T15:00:00.000Z');
  });
});

describe('toCairoLocalInput', () => {
  it('turns a UTC time back into a Cairo input value', () => {
    expect(toCairoLocalInput(new Date('2026-11-10T16:00:00Z'))).toBe('2026-11-10T18:00');
  });
});
