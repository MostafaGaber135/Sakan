import { cairoPeriodRange, periodOf, shiftPeriod } from '@/lib/money';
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
  reversesId: string | null;
  reversal: { id: string } | null;
  /** Set on a resident's summary lines (carried-over balance, adjustment); they count as neither. */
  summary?: string | null;
};

/** A cancelled entry and the entry cancelling it: both stay listed, neither counts. */
export function isCancelled(entry: Pick<StatementEntry, 'reversesId' | 'reversal'>) {
  return entry.reversesId !== null || entry.reversal !== null;
}

/** A reversal belongs with what it cancels, so its sign is read the other way round. */
function direction(entry: StatementEntry) {
  return entry.reversesId === null ? entry.amountPiasters : -entry.amountPiasters;
}

export function parseStatementQuery(params: SearchParams) {
  return {
    range: oneOf(firstParam(params, 'range'), STATEMENT_RANGES, '3m'),
    kind: oneOf(firstParam(params, 'kind'), STATEMENT_KINDS, 'all'),
  };
}

export function rangeStart(range: StatementRange, now: Date) {
  const months = RANGE_MONTHS[range];
  if (months === null) {
    return null;
  }
  return cairoPeriodRange(shiftPeriod(periodOf(now), -(months - 1))).start;
}

export function widerRange(range: StatementRange): StatementRange | null {
  const index = STATEMENT_RANGES.indexOf(range);
  return STATEMENT_RANGES[index + 1] ?? null;
}

function matchesKind(entry: StatementEntry, kind: StatementKind) {
  if (kind === 'charges') {
    return direction(entry) > 0;
  }
  if (kind === 'payments') {
    return direction(entry) < 0;
  }
  return true;
}

export function buildStatementView<Entry extends StatementEntry>(
  entries: Entry[],
  { start, kind }: { start: Date | null; kind: StatementKind },
) {
  const before = start ? entries.filter((entry) => entry.createdAt < start) : [];
  const inRange = start ? entries.filter((entry) => entry.createdAt >= start) : entries;
  const counted = inRange.filter((entry) => !isCancelled(entry) && !entry.summary);
  const charges = counted.filter((entry) => entry.amountPiasters > 0);
  const payments = counted.filter((entry) => entry.amountPiasters < 0);

  return {
    entries: inRange.filter((entry) => matchesKind(entry, kind)).reverse(),
    openingBalance: before.at(-1)?.balanceAfter ?? 0,
    closingBalance: entries.at(-1)?.balanceAfter ?? 0,
    // The table's bottom row adds its columns as shown, so it matches the rows above it.
    columnCharges: inRange.reduce((sum, entry) => sum + Math.max(entry.amountPiasters, 0), 0),
    columnPayments: inRange.reduce((sum, entry) => sum + Math.max(-entry.amountPiasters, 0), 0),
    chargesPiasters: charges.reduce((sum, entry) => sum + entry.amountPiasters, 0),
    paymentsPiasters: payments.reduce((sum, entry) => sum - entry.amountPiasters, 0),
    monthlyFees: charges.filter((entry) => entry.period !== null).length,
    sharedBills: charges.filter((entry) => entry.expenseId !== null).length,
    paymentCount: payments.length,
    inRangeCount: inRange.length,
    hasOlder: before.length > 0,
  };
}
