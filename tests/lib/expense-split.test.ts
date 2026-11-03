import { describe, expect, it } from 'vitest';
import { explainShare, splitShares, splitWeight } from '@/lib/expense-split';

const UNITS = [
  { id: 'a', areaSqm: 140, occupants: 4 },
  { id: 'b', areaSqm: 120, occupants: 0 },
  { id: 'c', areaSqm: 95, occupants: 2 },
];

describe('splitWeight', () => {
  it('weighs units by the chosen method', () => {
    expect(UNITS.map((unit) => splitWeight('EQUAL', unit))).toEqual([1, 1, 1]);
    expect(UNITS.map((unit) => splitWeight('BY_AREA', unit))).toEqual([140, 120, 95]);
    expect(UNITS.map((unit) => splitWeight('BY_OCCUPANTS', unit))).toEqual([4, 0, 2]);
  });
});

describe('splitShares', () => {
  it('returns shares that add up to the bill exactly', () => {
    const shares = splitShares(100_000, 'BY_AREA', UNITS);

    expect(shares?.reduce((sum, share) => sum + share, 0)).toBe(100_000);
  });

  it('returns null when nothing can carry the bill', () => {
    expect(
      splitShares(100_000, 'BY_OCCUPANTS', [{ id: 'x', areaSqm: 90, occupants: 0 }]),
    ).toBeNull();
    expect(splitShares(100_000, 'EQUAL', [])).toBeNull();
    expect(splitShares(0, 'EQUAL', UNITS)).toBeNull();
  });
});

describe('explainShare', () => {
  const bill = { amountPiasters: 100_000, splitMethod: 'BY_AREA' as const };

  it("explains a share that today's units still reproduce", () => {
    const shares = splitShares(bill.amountPiasters, bill.splitMethod, UNITS)!;

    expect(explainShare(bill, UNITS, 'a', shares[0])).toEqual({ weight: 140, totalWeight: 355 });
  });

  it('refuses to explain a share the units no longer reproduce', () => {
    expect(explainShare(bill, UNITS, 'a', 12_345)).toBeNull();
    expect(explainShare(bill, UNITS, 'missing', 1)).toBeNull();
  });
});
