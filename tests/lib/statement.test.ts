import { describe, expect, it } from 'vitest';
import { buildStatementView, parseStatementQuery, rangeStart, widerRange } from '@/lib/statement';

const NOW = new Date('2026-10-31T12:00:00Z');

function entry(
  amountPiasters: number,
  createdAt: string,
  extra: { period?: string; expenseId?: string; reversesId?: string; reversed?: boolean } = {},
) {
  return {
    amountPiasters,
    createdAt: new Date(createdAt),
    period: extra.period ?? null,
    expenseId: extra.expenseId ?? null,
    reversesId: extra.reversesId ?? null,
    reversal: extra.reversed ? { id: 'r1' } : null,
  };
}

function withBalances(entries: ReturnType<typeof entry>[]) {
  let balance = 0;
  return entries.map((item) => {
    balance += item.amountPiasters;
    return { ...item, balanceAfter: balance };
  });
}

const LEDGER = withBalances([
  entry(100_000, '2026-07-01T04:00:00Z', { period: '2026-07' }),
  entry(206_250, '2026-08-01T04:00:00Z', { period: '2026-08' }),
  entry(-206_250, '2026-08-06T17:45:00Z'),
  entry(78_401, '2026-10-20T12:40:00Z', { expenseId: 'e1' }),
  entry(206_250, '2026-10-01T04:00:00Z', { period: '2026-10' }),
]);

describe('statement ranges', () => {
  it('starts "last 3 months" on the first of the oldest month, at midnight in Cairo', () => {
    // 1 August 2026 00:00 in Cairo is 21:00 UTC the day before (summer time, UTC+3).
    expect(rangeStart('3m', NOW)?.toISOString()).toBe('2026-07-31T21:00:00.000Z');
    expect(rangeStart('all', NOW)).toBeNull();
  });

  it('widens step by step until everything is shown', () => {
    expect(widerRange('3m')).toBe('6m');
    expect(widerRange('12m')).toBe('all');
    expect(widerRange('all')).toBeNull();
  });

  it('defaults to the last 3 months of everything', () => {
    expect(parseStatementQuery({ range: 'week', kind: 'refunds' })).toEqual({
      range: '3m',
      kind: 'all',
    });
  });
});

describe('buildStatementView', () => {
  const start = rangeStart('3m', NOW);

  it('carries the balance from before the range as the opening balance', () => {
    const view = buildStatementView(LEDGER, { start, kind: 'all' });

    expect(view.openingBalance).toBe(100_000);
    expect(view.closingBalance).toBe(384_651);
    expect(view.hasOlder).toBe(true);
    expect(view.inRangeCount).toBe(4);
  });

  it('totals charges and payments inside the range and counts their kinds', () => {
    const view = buildStatementView(LEDGER, { start, kind: 'all' });

    expect(view.chargesPiasters).toBe(490_901);
    expect(view.paymentsPiasters).toBe(206_250);
    expect(view.monthlyFees).toBe(2);
    expect(view.sharedBills).toBe(1);
    expect(view.paymentCount).toBe(1);
  });

  it('lists newest first and filters by kind', () => {
    const payments = buildStatementView(LEDGER, { start, kind: 'payments' }).entries;
    const charges = buildStatementView(LEDGER, { start, kind: 'charges' }).entries;

    expect(payments.map((item) => item.amountPiasters)).toEqual([-206_250]);
    expect(charges[0].amountPiasters).toBe(206_250);
  });

  it('shows everything with no start and no older entries', () => {
    const view = buildStatementView(LEDGER, { start: null, kind: 'all' });

    expect(view.openingBalance).toBe(0);
    expect(view.hasOlder).toBe(false);
    expect(view.entries).toHaveLength(5);
  });

  it('shows a cancelled payment and its reversal under payments without counting either', () => {
    const ledger = withBalances([
      entry(206_250, '2026-10-01T04:00:00Z', { period: '2026-10' }),
      entry(-100_000, '2026-10-05T10:00:00Z', { reversed: true }),
      entry(100_000, '2026-10-05T10:05:00Z', { reversesId: 'p1' }),
      entry(-50_000, '2026-10-06T10:00:00Z'),
    ]);

    const view = buildStatementView(ledger, { start, kind: 'all' });
    const payments = buildStatementView(ledger, { start, kind: 'payments' }).entries;

    expect(view.chargesPiasters).toBe(206_250);
    expect(view.paymentsPiasters).toBe(50_000);
    expect(view.paymentCount).toBe(1);
    expect(view.closingBalance).toBe(156_250);
    expect(payments.map((item) => item.amountPiasters)).toEqual([-50_000, 100_000, -100_000]);
  });

  it('adds up the charge and payment columns as shown, cancelled entries included', () => {
    const ledger = withBalances([
      entry(206_250, '2026-10-01T04:00:00Z', { period: '2026-10' }),
      entry(-100_000, '2026-10-05T10:00:00Z', { reversed: true }),
      entry(100_000, '2026-10-05T10:05:00Z', { reversesId: 'p1' }),
    ]);

    const view = buildStatementView(ledger, { start, kind: 'all' });

    expect(view.columnCharges).toBe(306_250);
    expect(view.columnPayments).toBe(100_000);
    expect(view.columnCharges - view.columnPayments).toBe(
      view.closingBalance - view.openingBalance,
    );
  });
});
