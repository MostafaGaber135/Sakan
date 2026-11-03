import { describe, expect, it } from 'vitest';
import { parseUnitListQuery, sortUnits, unitTotals } from '@/lib/units';

const UNITS = [
  { number: 'A-201', areaSqm: 140, occupants: 5, balance: 175_000 },
  { number: 'A-101', areaSqm: 120, occupants: 4, balance: -25_000 },
  { number: 'A-1001', areaSqm: 95, occupants: 2, balance: 0 },
];

describe('parseUnitListQuery', () => {
  it('reads the building, the selected unit and the sort', () => {
    expect(parseUnitListQuery({ building: 'b1', unit: 'u1', sort: 'area', dir: 'desc' })).toEqual({
      buildingId: 'b1',
      selectedUnitId: 'u1',
      sort: 'area',
      direction: 'desc',
    });
  });

  it('defaults to every building, sorted by unit number', () => {
    expect(parseUnitListQuery({ sort: 'floor' })).toEqual({
      buildingId: null,
      selectedUnitId: null,
      sort: 'unit',
      direction: 'asc',
    });
  });
});

describe('sortUnits', () => {
  it('sorts unit numbers naturally, so 201 comes before 1001', () => {
    expect(sortUnits(UNITS, 'unit', 'asc').map((unit) => unit.number)).toEqual([
      'A-101',
      'A-201',
      'A-1001',
    ]);
  });

  it('sorts by balance and area both ways', () => {
    expect(sortUnits(UNITS, 'balance', 'desc')[0].number).toBe('A-201');
    expect(sortUnits(UNITS, 'area', 'asc')[0].number).toBe('A-1001');
  });

  it('does not change the original list', () => {
    sortUnits(UNITS, 'area', 'asc');
    expect(UNITS[0].number).toBe('A-201');
  });
});

describe('unitTotals', () => {
  it('adds area and occupants and counts only what is owed', () => {
    expect(unitTotals(UNITS)).toEqual({
      count: 3,
      areaSqm: 355,
      occupants: 11,
      owedPiasters: 175_000,
    });
  });
});
