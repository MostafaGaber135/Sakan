import { describe, expect, it } from 'vitest';
import { splitShares } from '@/lib/expense-split';
import { describeStatementEntry } from '@/lib/statement-entry';
import { isolate } from '@/lib/bidi';
import { ar } from '@/lib/i18n/dictionaries/ar';

const UNITS = [
  { id: 'a301', areaSqm: 165, occupants: 4 },
  { id: 'b101', areaSqm: 110, occupants: 3 },
];

const CONTEXT = {
  unitId: 'a301',
  unit: { areaSqm: 165 },
  feePlan: { method: 'BY_AREA' as const, amountPiasters: 1_250 },
  splitUnits: UNITS,
};

describe('describeStatementEntry', () => {
  it('explains a monthly fee charged at the current rate', () => {
    expect(
      describeStatementEntry(
        {
          description: 'Monthly fee 2026-11',
          amountPiasters: 206_250,
          period: '2026-11',
          expense: null,
        },
        CONTEXT,
      ),
    ).toEqual({ title: 'Monthly fee — 2026-11', detail: 'EGP 12.50 × 165 m²' });
  });

  it('leaves out the rate when the fee was charged at an older rate', () => {
    const described = describeStatementEntry(
      {
        description: 'Monthly fee 2026-08',
        amountPiasters: 180_000,
        period: '2026-08',
        expense: null,
      },
      CONTEXT,
    );

    expect(described.detail).toBeNull();
  });

  it("explains a shared bill that today's units still reproduce", () => {
    const bill = { amountPiasters: 684_230, splitMethod: 'BY_AREA' as const };
    const [share] = splitShares(bill.amountPiasters, bill.splitMethod, UNITS)!;

    expect(
      describeStatementEntry(
        {
          description: 'Share of: Electricity — common areas',
          amountPiasters: share,
          period: null,
          expense: bill,
        },
        CONTEXT,
      ),
    ).toEqual({
      title: 'Electricity — common areas',
      detail: 'Split by area · 165 of 275 m² of EGP 6,842.30',
    });
  });

  it('falls back to "Shared bill" when the basis changed since', () => {
    const described = describeStatementEntry(
      {
        description: 'Share of: Water bill',
        amountPiasters: 1,
        period: null,
        expense: { amountPiasters: 191_040, splitMethod: 'BY_OCCUPANTS' },
      },
      CONTEXT,
    );

    expect(described.detail).toBe('Shared bill of EGP 1,910.40');
  });

  it('keeps payment descriptions as they were recorded', () => {
    expect(
      describeStatementEntry(
        { description: 'Payment · cash', amountPiasters: -206_250, period: null, expense: null },
        CONTEXT,
      ),
    ).toEqual({ title: 'Payment · cash', detail: null });
  });

  it('names a reversal by what it cancels and shows the reason', () => {
    const reversal = { period: null, expense: null, reversesId: 'p1', description: 'Typed twice' };

    expect(describeStatementEntry({ ...reversal, amountPiasters: 10_000 }, CONTEXT)).toEqual({
      title: 'Payment cancelled',
      detail: 'Typed twice',
    });
    expect(describeStatementEntry({ ...reversal, amountPiasters: -10_000 }, CONTEXT).title).toBe(
      'Charge cancelled',
    );
  });

  it('names the month a cancelled monthly fee was for', () => {
    const reversal = {
      period: null,
      expense: null,
      reversesId: 'c1',
      description: 'Charged twice',
      amountPiasters: -20_625,
      reverses: { period: '2026-12', description: 'Monthly fee — 2026-12', expenseId: null },
    };

    expect(describeStatementEntry(reversal, CONTEXT)).toEqual({
      title: 'Charge cancelled: 2026-12',
      detail: 'Charged twice',
    });
    expect(describeStatementEntry(reversal, CONTEXT, ar.statement.entry).title).toBe(
      'إلغاء مستحق: 2026-12',
    );
  });

  it('names the bill a cancelled share was for, isolated from the words around it', () => {
    const reversal = {
      period: null,
      expense: null,
      reversesId: 's1',
      description: 'Bill cancelled',
      amountPiasters: -5_000,
      reverses: { period: null, description: 'Share of: Elevator repair', expenseId: 'e1' },
    };

    expect(describeStatementEntry(reversal, CONTEXT).title).toBe(
      `Charge cancelled: ${isolate('Elevator repair')}`,
    );
  });

  it('falls back to a plain title when it does not know what was cancelled', () => {
    const reversal = { period: null, expense: null, reversesId: 'c1', description: 'Wrong' };

    expect(
      describeStatementEntry({ ...reversal, amountPiasters: -1_000, reverses: null }, CONTEXT)
        .title,
    ).toBe('Charge cancelled');
  });
});
