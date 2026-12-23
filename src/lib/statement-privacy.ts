import { startOfCairoDay, startOfNextCairoDay, cairoDateOf } from '@/lib/dates';

/**
 * What a resident may see of their unit's account.
 *
 * Admins and treasurers see every entry. A resident sees the entries made while they lived there,
 * counted in whole Cairo days from the day they moved in to the day they left. Everything before
 * that shows as one line, the balance carried over; time they were away (someone who left and came
 * back) shows as one line too. Neither line says who paid what. If an entry they cannot see is
 * cancelled while they live there, the cancellation shows as a plain adjustment, without its
 * reason or who recorded it.
 */

export type Stay = { startDate: Date; endDate: Date | null };
export type Window = { start: Date; end: Date | null };

export function stayWindows(stays: readonly Stay[]): Window[] {
  return stays.map((stay) => ({
    start: startOfCairoDay(cairoDateOf(stay.startDate)),
    end: stay.endDate ? startOfNextCairoDay(stay.endDate) : null,
  }));
}

export function isWithinWindows(instant: Date, windows: readonly Window[]) {
  return windows.some(
    (window) => instant >= window.start && (window.end === null || instant < window.end),
  );
}

/** carried: before they first moved in. away: between two stays. adjustment: see above. */
export type SummaryKind = 'carried' | 'away' | 'adjustment';

type LedgerRow = {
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

export type ResidentRow<Row extends LedgerRow> = Row & { summary: SummaryKind | null };

function summaryRow<Row extends LedgerRow>(
  template: Row,
  kind: SummaryKind,
  fields: { id: string; amountPiasters: number; balanceAfter: number; createdAt: Date },
): ResidentRow<Row> {
  return {
    ...template,
    ...fields,
    type: 'ADJUSTMENT',
    period: null,
    expenseId: null,
    reversesId: null,
    reversal: null,
    // Never say which charge an adjustment cancels: it may be an earlier occupant's.
    reverses: null,
    description: '',
    createdBy: null,
    attachments: [],
    expense: null,
    summary: kind,
  };
}

/** Entries oldest first, each with its running balance, as getUnitStatement returns them. */
export function residentStatement<Row extends LedgerRow>(
  entries: readonly Row[],
  windows: readonly Window[],
): ResidentRow<Row>[] {
  const firstStart = windows.reduce<Date | null>(
    (earliest, window) => (earliest === null || window.start < earliest ? window.start : earliest),
    null,
  );
  const visible = new Set(
    entries.filter((entry) => isWithinWindows(entry.createdAt, windows)).map((entry) => entry.id),
  );

  const rows: ResidentRow<Row>[] = [];
  let hidden: Row[] = [];
  const flush = (next: Row | undefined) => {
    if (hidden.length === 0) {
      return;
    }
    const last = hidden.at(-1)!;
    const before = firstStart !== null && last.createdAt < firstStart;
    const kind: SummaryKind = before ? 'carried' : 'away';
    rows.push(
      summaryRow(last, kind, {
        id: `${kind}-${last.id}`,
        amountPiasters: hidden.reduce((sum, entry) => sum + entry.amountPiasters, 0),
        balanceAfter: last.balanceAfter,
        // Dated at the start of the stay that follows, so it sorts just before it.
        createdAt: before && firstStart ? firstStart : (next?.createdAt ?? last.createdAt),
      }),
    );
    hidden = [];
  };

  for (const entry of entries) {
    if (!visible.has(entry.id)) {
      hidden.push(entry);
      continue;
    }
    flush(entry);
    if (entry.reversesId !== null && !visible.has(entry.reversesId)) {
      rows.push(
        summaryRow(entry, 'adjustment', {
          id: entry.id,
          amountPiasters: entry.amountPiasters,
          balanceAfter: entry.balanceAfter,
          createdAt: entry.createdAt,
        }),
      );
      continue;
    }
    rows.push({ ...entry, summary: null });
  }
  flush(undefined);
  return rows;
}
