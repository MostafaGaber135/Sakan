// Shapes a unit's ledger into the statement view: a date range, a charges/payments filter,
// the opening balance before the range and the totals inside it. Entries arrive oldest first.
import { periodOf, periodRange, shiftPeriod } from '@/lib/money';
import { firstParam, oneOf, type SearchParams } from '@/lib/search-params';

export const STATEMENT_RANGES = ['3m', '6m', '12m', 'all'] as const;
export const STATEMENT_KINDS = ['all', 'charges', 'payments'] as const;

export type StatementRange = (typeof STATEMENT_RANGES)[number];
export type StatementKind = (typeof STATEMENT_KINDS)[number];

const RANGE_MONTHS: Record<StatementRange, number | null> = {
  '3m': 3,
  '6m': 6,
  '12m': 12,
  all: null,
};

export const RANGE_LABELS: Record<StatementRange, string> = {
  '3m': 'Last 3 months',
  '6m': 'Last 6 months',
  '12m': 'Last 12 months',
  all: 'All time',
};

type StatementEntry = {
  amountPiasters: number;
  balanceAfter: number;
  createdAt: Date;
  period: string | null;
  expenseId: string | null;
};

export function parseStatementQuery(params: SearchParams) {
  return {
    range: oneOf(firstParam(params, 'range'), STATEMENT_RANGES, '3m'),
    kind: oneOf(firstParam(params, 'kind'), STATEMENT_KINDS, 'all'),
  };
}

/** The first day of the oldest month in the range; "last 3 months" in October starts on 1 Aug. */
export function rangeStart(range: StatementRange, now: Date) {
  const months = RANGE_MONTHS[range];
  if (months === null) {
    return null;
  }
  return periodRange(shiftPeriod(periodOf(now), -(months - 1))).start;
}

/** The next wider range, for "Older entries"; null once everything is shown. */
export function widerRange(range: StatementRange): StatementRange | null {
  const index = STATEMENT_RANGES.indexOf(range);
  return STATEMENT_RANGES[index + 1] ?? null;
}

function matchesKind(entry: StatementEntry, kind: StatementKind) {
  if (kind === 'charges') {
    return entry.amountPiasters > 0;
  }
  if (kind === 'payments') {
    return entry.amountPiasters < 0;
  }
  return true;
}

export function buildStatementView<Entry extends StatementEntry>(
  entries: Entry[],
  { start, kind }: { start: Date | null; kind: StatementKind },
) {
  const before = start ? entries.filter((entry) => entry.createdAt < start) : [];
  const inRange = start ? entries.filter((entry) => entry.createdAt >= start) : entries;
  const charges = inRange.filter((entry) => entry.amountPiasters > 0);
  const payments = inRange.filter((entry) => entry.amountPiasters < 0);

  return {
    entries: inRange.filter((entry) => matchesKind(entry, kind)).reverse(),
    openingBalance: before.at(-1)?.balanceAfter ?? 0,
    closingBalance: entries.at(-1)?.balanceAfter ?? 0,
    chargesPiasters: charges.reduce((sum, entry) => sum + entry.amountPiasters, 0),
    paymentsPiasters: payments.reduce((sum, entry) => sum - entry.amountPiasters, 0),
    monthlyFees: charges.filter((entry) => entry.period !== null).length,
    sharedBills: charges.filter((entry) => entry.expenseId !== null).length,
    paymentCount: payments.length,
    inRangeCount: inRange.length,
    hasOlder: before.length > 0,
  };
}
