import type { SplitMethod } from '@/generated/prisma/client';
import { explainShare, type SplittableUnit } from '@/lib/expense-split';
import { calculateMonthlyFee, formatAmount, formatEGP, type FeePlanInput } from '@/lib/money';
import { en } from '@/lib/i18n/dictionaries/en';
import { isolate } from '@/lib/bidi';

const SHARE_PREFIX = 'Share of: ';
const DEFAULT_PAYMENT_DESCRIPTION = 'Payment';

export type EntryText = typeof en.statement.entry;

function splitPhrase(method: SplitMethod, weight: number, total: number, text: EntryText) {
  switch (method) {
    case 'BY_AREA':
      return text.byArea(weight, total.toLocaleString('en-US'));
    case 'BY_OCCUPANTS':
      return text.byOccupants(weight, total);
    case 'EQUAL':
      return text.equally(weight, total);
  }
}

type DescribedEntry = {
  description: string;
  amountPiasters: number;
  period: string | null;
  expense: { amountPiasters: number; splitMethod: SplitMethod | null } | null;
  reversesId?: string | null;
  /** The entry a reversal cancels. Left out of a resident's neutral adjustment line. */
  reverses?: { period: string | null; description: string; expenseId: string | null } | null;
};

type DescribeContext = {
  unitId: string;
  unit: { areaSqm: number };
  feePlan: FeePlanInput | null;
  splitUnits: SplittableUnit[];
};

function billTitle(description: string) {
  return description.startsWith(SHARE_PREFIX)
    ? description.slice(SHARE_PREFIX.length)
    : description;
}

/** "Charge cancelled: 2026-12", or the bill's name for a share of a bill. */
function cancelledChargeTitle(entry: DescribedEntry, text: EntryText) {
  const cancelled = entry.reverses;
  if (cancelled?.period) {
    return text.chargeCancelledFor(cancelled.period);
  }
  if (cancelled?.expenseId && cancelled.description) {
    return text.chargeCancelledFor(isolate(billTitle(cancelled.description)));
  }
  return text.chargeCancelled;
}

function monthlyFeeDetail(entry: DescribedEntry, context: DescribeContext, text: EntryText) {
  const plan = context.feePlan;
  if (!plan || calculateMonthlyFee(plan, context.unit) !== entry.amountPiasters) {
    return null;
  }
  return plan.method === 'BY_AREA'
    ? text.perArea(formatAmount(plan.amountPiasters), context.unit.areaSqm)
    : text.fixedFee;
}

function shareDetail(entry: DescribedEntry, context: DescribeContext, text: EntryText) {
  const bill = entry.expense;
  if (!bill?.splitMethod) {
    return null;
  }
  const basis = explainShare(
    { amountPiasters: bill.amountPiasters, splitMethod: bill.splitMethod },
    context.splitUnits,
    context.unitId,
    entry.amountPiasters,
  );
  const prefix = basis
    ? splitPhrase(bill.splitMethod, basis.weight, basis.totalWeight, text)
    : text.sharedBill;
  return text.ofBill(prefix, formatEGP(bill.amountPiasters));
}

export function describeStatementEntry(
  entry: DescribedEntry,
  context: DescribeContext,
  text: EntryText = en.statement.entry,
) {
  if (entry.reversesId) {
    // A reversal's description holds the reason; it gives back a payment or takes back a charge.
    const title =
      entry.amountPiasters > 0 ? text.paymentCancelled : cancelledChargeTitle(entry, text);
    return { title, detail: entry.description };
  }
  if (entry.period) {
    return { title: text.monthlyFee(entry.period), detail: monthlyFeeDetail(entry, context, text) };
  }
  if (entry.expense) {
    return {
      title: billTitle(entry.description),
      detail: shareDetail(entry, context, text),
    };
  }
  const title =
    entry.description === DEFAULT_PAYMENT_DESCRIPTION ? text.payment : entry.description;
  return { title, detail: null };
}
