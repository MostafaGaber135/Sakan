import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '@/lib/csv';
import { chargePreview, feePlanPreview } from '@/lib/fees';

const UNITS = [
  { id: 'a', number: 'A-301', areaSqm: 165 },
  { id: 'b', number: 'B-102', areaSqm: 95 },
  { id: 'c', number: 'A-101', areaSqm: 140 },
];

const PER_SQM = { method: 'BY_AREA' as const, amountPiasters: 1_250 };

describe('feePlanPreview', () => {
  it('totals the plan and finds the smallest and largest fee', () => {
    const preview = feePlanPreview(PER_SQM, UNITS);

    expect(preview?.totalPiasters).toBe(500_000);
    expect(preview?.totalAreaSqm).toBe(400);
    expect(preview?.smallest).toEqual({ unit: UNITS[1], fee: 118_750 });
    expect(preview?.largest).toEqual({ unit: UNITS[0], fee: 206_250 });
  });

  it('has nothing to preview without units', () => {
    expect(feePlanPreview(PER_SQM, [])).toBeNull();
  });
});

describe('chargePreview', () => {
  it('charges only the units not charged yet', () => {
    expect(chargePreview(PER_SQM, UNITS, new Set(['a']))).toEqual({
      toCharge: 2,
      unitCount: 3,
      totalPiasters: 293_750,
    });
  });

  it('charges nothing without a fee plan', () => {
    expect(chargePreview(null, UNITS, new Set()).totalPiasters).toBe(0);
  });
});

describe('csv', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Nile Tower, Zamalek')).toBe('"Nile Tower, Zamalek"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(12.5)).toBe('12.5');
  });

  it('stops spreadsheet formulas from running', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+20 100')).toBe("'+20 100");
  });

  it('keeps negative numbers as numbers', () => {
    expect(csvCell(-12.5)).toBe('-12.5');
  });

  it('joins rows with CRLF', () => {
    expect(toCsv(['Unit', 'Balance'], [['A-301', '3187.60']])).toBe(
      'Unit,Balance\r\nA-301,3187.60',
    );
  });
});
