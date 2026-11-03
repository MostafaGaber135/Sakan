// Names a unit balance: above zero the unit owes, below zero it has credit, zero is paid up.
// Every screen and export uses these words, so the meaning never depends on colour alone.
import { firstParam, oneOf, type SearchParams } from '@/lib/search-params';

export type BalanceStatus = 'owes' | 'paid' | 'credit';

export const BALANCE_STATUSES: readonly BalanceStatus[] = ['owes', 'paid', 'credit'];

const STATUS_WORDS: Record<BalanceStatus, string> = {
  owes: 'owes',
  paid: 'paid up',
  credit: 'credit',
};

export function balanceStatus(balance: number): BalanceStatus {
  if (balance > 0) {
    return 'owes';
  }
  return balance < 0 ? 'credit' : 'paid';
}

export function balanceWord(balance: number) {
  return STATUS_WORDS[balanceStatus(balance)];
}

const BALANCE_FILTERS = ['all', ...BALANCE_STATUSES] as const;
const BALANCE_SORTS = ['unit', 'balance'] as const;
const DIRECTIONS = ['asc', 'desc'] as const;

export type BalanceFilter = (typeof BALANCE_FILTERS)[number];
export type BalanceSort = (typeof BALANCE_SORTS)[number];

export const BALANCES_PAGE_SIZE = 10;

export function parseBalanceQuery(params: SearchParams) {
  return {
    status: oneOf(firstParam(params, 'status'), BALANCE_FILTERS, 'all'),
    sort: oneOf(firstParam(params, 'sort'), BALANCE_SORTS, 'balance'),
    direction: oneOf(firstParam(params, 'dir'), DIRECTIONS, 'desc'),
    showAll: firstParam(params, 'show') === 'all',
  };
}

type BalanceRow = { number: string; balance: number };

export function countByStatus(rows: BalanceRow[]) {
  const counts: Record<BalanceFilter, number> = { all: rows.length, owes: 0, paid: 0, credit: 0 };
  for (const row of rows) {
    counts[balanceStatus(row.balance)] += 1;
  }
  return counts;
}

/** Owed and credit totals, both positive, and the net still owed. */
export function balanceTotals(rows: BalanceRow[]) {
  const owed = rows.reduce((sum, row) => sum + Math.max(0, row.balance), 0);
  const credit = rows.reduce((sum, row) => sum + Math.max(0, -row.balance), 0);
  return { owedPiasters: owed, creditPiasters: credit, netPiasters: owed - credit };
}

export function shapeBalances<Row extends BalanceRow>(
  rows: Row[],
  query: ReturnType<typeof parseBalanceQuery>,
) {
  const filtered = rows
    .filter((row) => query.status === 'all' || balanceStatus(row.balance) === query.status)
    .sort((a, b) => {
      const order =
        query.sort === 'balance'
          ? a.balance - b.balance
          : a.number.localeCompare(b.number, 'en', { numeric: true });
      return query.direction === 'asc' ? order : -order;
    });
  return {
    visible: query.showAll ? filtered : filtered.slice(0, BALANCES_PAGE_SIZE),
    total: filtered.length,
  };
}
