import { describe, expect, it } from 'vitest';
import {
  BALANCES_PAGE_SIZE,
  balanceTotals,
  countByStatus,
  parseBalanceQuery,
  shapeBalances,
} from '@/lib/balances';

const ROWS = [
  { number: 'A-101', balance: 350_000 },
  { number: 'A-102', balance: 0 },
  { number: 'A-202', balance: -25_000 },
  { number: 'B-202', balance: 118_750 },
];

describe('balances', () => {
  it('defaults to every unit, largest balance first', () => {
    const query = parseBalanceQuery({});

    expect(query).toEqual({ status: 'all', sort: 'balance', direction: 'desc', page: 1 });
    expect(shapeBalances(ROWS, query).visible.map((row) => row.number)).toEqual([
      'A-101',
      'B-202',
      'A-102',
      'A-202',
    ]);
  });

  it('filters by status and sorts by unit', () => {
    const query = parseBalanceQuery({ status: 'owes', sort: 'unit', dir: 'asc' });

    expect(shapeBalances(ROWS, query).visible.map((row) => row.number)).toEqual(['A-101', 'B-202']);
  });

  it('counts each status and totals owed and credit separately', () => {
    expect(countByStatus(ROWS)).toEqual({ all: 4, owes: 2, paid: 1, credit: 1 });
    expect(balanceTotals(ROWS)).toEqual({
      owedPiasters: 468_750,
      creditPiasters: 25_000,
      netPiasters: 443_750,
    });
  });

  it('splits the list into pages', () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      number: `U-${index}`,
      balance: index,
    }));

    expect(shapeBalances(many, parseBalanceQuery({})).visible).toHaveLength(BALANCES_PAGE_SIZE);
    expect(shapeBalances(many, parseBalanceQuery({ page: '2' })).visible).toHaveLength(
      12 - BALANCES_PAGE_SIZE,
    );
  });
});
