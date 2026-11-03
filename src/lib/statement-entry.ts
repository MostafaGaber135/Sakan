// The title and the small explanation line of one statement row: what was charged and why.
// Explanations come from today's fee plan and units, and only appear when they still add up.
import type { SplitMethod } from '@/generated/prisma/client';
import { explainShare, type SplittableUnit } from '@/lib/expense-split';
import { calculateMonthlyFee, formatAmount, formatEGP, type FeePlanInput } from '@/lib/money';

const SHARE_PREFIX = 'Share of: ';

const SPLIT_PHRASES: Record<SplitMethod, (weight: number, total: number) => string> = {
  BY_AREA: (weight, total) => `Split by area · ${weight} of ${total.toLocaleString('en-US')} m²`,
  BY_OCCUPANTS: (weight, total) => `Split by occupants · ${weight} of ${total}`,
  EQUAL: (weight, total) => `Split equally · ${weight} of ${total}`,
};

type DescribedEntry = {
  description: string;
  amountPiasters: number;
  period: string | null;
  expense: { amountPiasters: number; splitMethod: SplitMethod | null } | null;
};

type DescribeContext = {
  unitId: string;
  unit: { areaSqm: number };
  feePlan: FeePlanInput | null;
  splitUnits: SplittableUnit[];
};

function monthlyFeeDetail(entry: DescribedEntry, context: DescribeContext) {
  const plan = context.feePlan;
  if (!plan || calculateMonthlyFee(plan, context.unit) !== entry.amountPiasters) {
    return null;
  }
  return plan.method === 'BY_AREA'
    ? `EGP ${formatAmount(plan.amountPiasters)} × ${context.unit.areaSqm} m²`
    : 'Fixed monthly fee';
}

function shareDetail(entry: DescribedEntry, context: DescribeContext) {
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
    ? SPLIT_PHRASES[bill.splitMethod](basis.weight, basis.totalWeight)
    : 'Shared bill';
  return `${prefix} of ${formatEGP(bill.amountPiasters)}`;
}

export function describeStatementEntry(entry: DescribedEntry, context: DescribeContext) {
  if (entry.period) {
    return { title: `Monthly fee — ${entry.period}`, detail: monthlyFeeDetail(entry, context) };
  }
  if (entry.expense) {
    return {
      title: entry.description.startsWith(SHARE_PREFIX)
        ? entry.description.slice(SHARE_PREFIX.length)
        : entry.description,
      detail: shareDetail(entry, context),
    };
  }
  return { title: entry.description, detail: null };
}
