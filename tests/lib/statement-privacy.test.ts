import { describe, expect, it } from 'vitest';
import { cairoDateOf, startOfCairoDay, startOfNextCairoDay } from '@/lib/dates';
import { cairoPeriodRange } from '@/lib/money';
import { buildStatementView, rangeStart } from '@/lib/statement';
import { isWithinWindows, residentStatement, stayWindows } from '@/lib/statement-privacy';

describe('Cairo days and months', () => {
  it('starts a day at local midnight in winter and in summer time', () => {
    expect(startOfCairoDay('2026-01-15').toISOString()).toBe('2026-01-14T22:00:00.000Z');
    expect(startOfCairoDay('2026-07-15').toISOString()).toBe('2026-07-14T21:00:00.000Z');
  });

  it('starts the day summer time begins at 01:00, since midnight does not exist', () => {
    // Egypt moves the clocks forward at midnight on the last Friday of April: 24 April 2026.
    const start = startOfCairoDay('2026-04-24');
    expect(cairoDateOf(start)).toBe('2026-04-24');
    expect(cairoDateOf(new Date(start.getTime() - 1))).toBe('2026-04-23');
  });

  it('gives each month its own Cairo boundaries', () => {
    expect(cairoPeriodRange('2026-05')).toEqual({
      start: new Date('2026-04-30T21:00:00Z'),
      end: new Date('2026-05-31T21:00:00Z'),
    });
    expect(cairoPeriodRange('2026-12')).toEqual({
      start: new Date('2026-11-30T22:00:00Z'),
      end: new Date('2026-12-31T22:00:00Z'),
    });
    // October ends in summer time and November starts in winter time.
    expect(cairoPeriodRange('2026-11').start).toEqual(new Date('2026-10-31T22:00:00Z'));
  });

  it('starts the statement range at a Cairo month start', () => {
    expect(rangeStart('3m', new Date('2026-12-23T10:00:00Z'))).toEqual(
      new Date('2026-09-30T21:00:00Z'),
    );
  });

  it('ends a stay at the end of its last Cairo day', () => {
    const end = startOfNextCairoDay(new Date('2026-06-10T20:30:00Z')); // 23:30 in Cairo
    expect(end.toISOString()).toBe('2026-06-10T21:00:00.000Z');
  });
});

let sequence = 0;
function entry(at: string, amountPiasters: number, extra: Partial<Row> = {}): Row {
  sequence += 1;
  return {
    id: `e${sequence}`,
    type: amountPiasters > 0 ? 'CHARGE' : 'PAYMENT',
    amountPiasters,
    balanceAfter: 0,
    createdAt: new Date(at),
    period: null,
    expenseId: null,
    reversesId: null,
    reversal: null,
    description: amountPiasters > 0 ? 'Monthly fee' : 'Payment',
    createdBy: { name: 'Treasurer' },
    attachments: [{ id: 'receipt' }],
    expense: null,
    ...extra,
  };
}
type Row = {
  id: string;
  type: string;
  amountPiasters: number;
  balanceAfter: number;
  createdAt: Date;
  period: string | null;
  expenseId: string | null;
  reversesId: string | null;
  reversal: { id: string } | null;
  reverses?: { period: string | null; description: string; expenseId: string | null } | null;
  description: string;
  createdBy: unknown;
  attachments: unknown[];
  expense: unknown;
};

function withBalances(rows: Row[]) {
  let balance = 0;
  return rows.map((row) => {
    balance += row.amountPiasters;
    return { ...row, balanceAfter: balance };
  });
}

// Moved in on 1 June 2026 (stored at UTC midnight, like every move-in date).
const STAY = [{ startDate: new Date('2026-06-01T00:00:00Z'), endDate: null }];

describe('residentStatement', () => {
  it('shows one carried-over line, then only entries since the move-in day', () => {
    const entries = withBalances([
      entry('2026-04-01T08:00:00Z', 1000),
      entry('2026-04-20T08:00:00Z', -600, { description: 'Paid by the previous owner' }),
      entry('2026-05-01T08:00:00Z', 1000),
      // 1 June 00:30 in Cairo is still 31 May in UTC: it belongs to the new resident.
      entry('2026-05-31T21:30:00Z', 1000),
      entry('2026-06-05T08:00:00Z', -500),
    ]);

    const rows = residentStatement(entries, stayWindows(STAY));

    expect(rows.map((row) => [row.summary, row.amountPiasters, row.balanceAfter])).toEqual([
      ['carried', 1400, 1400],
      [null, 1000, 2400],
      [null, -500, 1900],
    ]);
    const carried = rows[0];
    expect(carried).toMatchObject({
      description: '',
      createdBy: null,
      attachments: [],
      type: 'ADJUSTMENT',
    });
    expect(carried.createdAt).toEqual(new Date('2026-05-31T21:00:00Z'));
    expect(JSON.stringify(rows)).not.toContain('previous owner');
  });

  it('shows a later cancellation of an earlier occupant’s entry as a plain adjustment', () => {
    const old = entry('2026-04-01T08:00:00Z', 1000);
    const cancel = entry('2026-06-10T08:00:00Z', -1000, {
      reversesId: old.id,
      description: 'Charged to the wrong owner',
    });
    const rows = residentStatement(withBalances([old, cancel]), stayWindows(STAY));

    expect(rows.map((row) => row.summary)).toEqual(['carried', 'adjustment']);
    expect(rows[1]).toMatchObject({
      amountPiasters: -1000,
      balanceAfter: 0,
      description: '',
      reversesId: null,
      createdBy: null,
      attachments: [],
    });
  });

  it('never says which month an earlier occupant’s cancelled charge was for', () => {
    const old = entry('2026-04-01T08:00:00Z', 1000, { period: '2026-04' });
    const cancel = entry('2026-06-10T08:00:00Z', -1000, {
      reversesId: old.id,
      reverses: { period: '2026-04', description: 'Monthly fee — 2026-04', expenseId: null },
      description: 'Charged to the wrong owner',
    });
    const rows = residentStatement(withBalances([old, cancel]), stayWindows(STAY));

    expect(rows[1]).toMatchObject({ summary: 'adjustment', reverses: null, period: null });
    expect(JSON.stringify(rows)).not.toContain('2026-04');
  });

  it('keeps a cancellation of the resident’s own entry as it is', () => {
    const mine = entry('2026-06-02T08:00:00Z', -500);
    const cancel = entry('2026-06-03T08:00:00Z', 500, {
      reversesId: mine.id,
      description: 'Twice',
    });
    const rows = residentStatement(withBalances([mine, cancel]), stayWindows(STAY));
    expect(rows.map((row) => [row.summary, row.description])).toEqual([
      [null, 'Payment'],
      [null, 'Twice'],
    ]);
  });

  it('shows someone who left and came back their own stays and one line for the gap', () => {
    const stays = [
      { startDate: new Date('2026-01-01T00:00:00Z'), endDate: new Date('2026-02-28T10:00:00Z') },
      { startDate: new Date('2026-05-01T00:00:00Z'), endDate: null },
    ];
    const entries = withBalances([
      entry('2025-12-01T08:00:00Z', 1000),
      entry('2026-01-05T08:00:00Z', 1000),
      entry('2026-02-28T20:00:00Z', -2000), // 22:00 in Cairo on 28 Feb, their last day
      entry('2026-03-05T08:00:00Z', 1000),
      entry('2026-04-05T08:00:00Z', -1000),
      entry('2026-05-02T08:00:00Z', 1000),
    ]);

    const rows = residentStatement(entries, stayWindows(stays));

    expect(rows.map((row) => [row.summary, row.amountPiasters, row.balanceAfter])).toEqual([
      ['carried', 1000, 1000],
      [null, 1000, 2000],
      [null, -2000, 0],
      ['away', 0, 0],
      [null, 1000, 1000],
    ]);
  });

  it('shows everything to a resident who was there from the start', () => {
    const entries = withBalances([entry('2026-06-02T08:00:00Z', 1000)]);
    expect(residentStatement(entries, stayWindows(STAY)).map((row) => row.summary)).toEqual([null]);
  });

  it('leaves summary lines out of the charge and payment counts, but not the balance', () => {
    const entries = withBalances([
      entry('2026-04-01T08:00:00Z', 1000),
      entry('2026-06-02T08:00:00Z', 1000),
      entry('2026-06-03T08:00:00Z', -800),
    ]);
    const view = buildStatementView(residentStatement(entries, stayWindows(STAY)), {
      start: null,
      kind: 'all',
    });
    expect(view).toMatchObject({
      chargesPiasters: 1000,
      paymentsPiasters: 800,
      paymentCount: 1,
      closingBalance: 1200,
    });
  });

  it('matches a receipt’s date against the same windows', () => {
    const windows = stayWindows(STAY);
    expect(isWithinWindows(new Date('2026-05-31T20:59:00Z'), windows)).toBe(false);
    expect(isWithinWindows(new Date('2026-05-31T21:00:00Z'), windows)).toBe(true);
  });
});
