import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '@/lib/csv';
import { chargePreview, feePlanChange, feePlanPreview } from '@/lib/fees';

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

describe('feePlanChange', () => {
  it('shows the old and new rate and the monthly total each gives', () => {
    const change = feePlanChange(PER_SQM, { method: 'BY_AREA', amountPiasters: 1_500 }, UNITS);

    expect(change).toMatchObject({
      current: PER_SQM,
      next: { method: 'BY_AREA', amountPiasters: 1_500 },
      currentTotalPiasters: 500_000,
      nextTotalPiasters: 600_000,
      suspiciousFactor: null,
      grows: true,
    });
  });

  it('asks nothing for a first plan or when nothing changes', () => {
    expect(feePlanChange(null, PER_SQM, UNITS)).toBeNull();
    expect(feePlanChange(PER_SQM, { ...PER_SQM }, UNITS)).toBeNull();
  });

  it('flags a rate that looks like a payment typed into the rate field', () => {
    // EGP 12.50 per m² becomes EGP 2,062.50: a whole month's fee for one unit.
    const change = feePlanChange(PER_SQM, { method: 'BY_AREA', amountPiasters: 206_250 }, UNITS);

    expect(change?.suspiciousFactor).toBe(165);
    expect(change?.grows).toBe(true);
    expect(change?.nextTotalPiasters).toBe(82_500_000);
  });

  it('flags a rate cut to a small part of the old one', () => {
    const change = feePlanChange(PER_SQM, { method: 'BY_AREA', amountPiasters: 125 }, UNITS);

    expect(change?.suspiciousFactor).toBe(10);
    expect(change?.grows).toBe(false);
  });

  it('compares totals, not rates, when the way of charging changes', () => {
    const change = feePlanChange(PER_SQM, { method: 'FIXED', amountPiasters: 150_000 }, UNITS);

    expect(change).toMatchObject({
      currentTotalPiasters: 500_000,
      nextTotalPiasters: 450_000,
      suspiciousFactor: null,
      grows: null,
    });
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
