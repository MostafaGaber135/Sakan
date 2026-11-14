import { describe, expect, it } from 'vitest';
import { categoryRows, expenseTotals, parseExpenseQuery, sortExpenses } from '@/lib/expenses';

function expense(
  amountPiasters: number,
  spentOn: string,
  splitMethod: 'BY_AREA' | null = null,
  voidedAt: Date | null = null,
) {
  return {
    amountPiasters,
    splitMethod,
    spentOn: new Date(spentOn),
    createdAt: new Date(spentOn),
    voidedAt,
  };
}

const MONTH = [
  expense(320_000, '2026-10-28'),
  expense(684_230, '2026-10-20', 'BY_AREA'),
  expense(42_000, '2026-10-03'),
];

describe('expenses', () => {
  it('sorts newest first by default and by amount on request', () => {
    expect(sortExpenses(MONTH, parseExpenseQuery({}))[0].amountPiasters).toBe(320_000);
    expect(
      sortExpenses(MONTH, parseExpenseQuery({ sort: 'amount', dir: 'asc' })).map(
        (item) => item.amountPiasters,
      ),
    ).toEqual([42_000, 320_000, 684_230]);
  });

  it('separates what the fund paid from what was billed to units', () => {
    expect(expenseTotals(MONTH)).toEqual({
      totalPiasters: 1_046_230,
      count: 3,
      fundOnlyPiasters: 362_000,
      sharedPiasters: 684_230,
      sharedCount: 1,
    });
  });

  it('leaves cancelled expenses out of every total', () => {
    const cancelled = expense(500_000, '2026-10-29', 'BY_AREA', new Date('2026-10-30'));
    expect(expenseTotals([...MONTH, cancelled])).toEqual(expenseTotals(MONTH));
  });

  it('lists every category, largest first, unspent ones last', () => {
    const rows = categoryRows([
      { category: 'ELEVATOR', totalPiasters: 320_000 },
      { category: 'SALARIES', totalPiasters: 1_450_000 },
    ]);

    expect(rows).toHaveLength(8);
    expect(rows[0]).toEqual({ category: 'SALARIES', totalPiasters: 1_450_000 });
    expect(rows[1].category).toBe('ELEVATOR');
    expect(rows.at(-1)?.totalPiasters).toBe(0);
  });
});
