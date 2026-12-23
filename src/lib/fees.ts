import { calculateMonthlyFee, type FeePlanInput } from '@/lib/money';

type FeeUnit = { id: string; number: string; areaSqm: number };

export function feePlanPreview(plan: FeePlanInput, units: FeeUnit[]) {
  if (units.length === 0) {
    return null;
  }
  const fees = units.map((unit) => ({ unit, fee: calculateMonthlyFee(plan, unit) }));
  const sorted = [...fees].sort((a, b) => a.fee - b.fee || a.unit.areaSqm - b.unit.areaSqm);
  return {
    totalPiasters: fees.reduce((sum, item) => sum + item.fee, 0),
    unitCount: units.length,
    totalAreaSqm: units.reduce((sum, unit) => sum + unit.areaSqm, 0),
    smallest: sorted[0],
    largest: sorted[sorted.length - 1],
  };
}

export function chargePreview(
  plan: FeePlanInput | null,
  units: FeeUnit[],
  chargedUnitIds: Set<string>,
) {
  const pending = units.filter((unit) => !chargedUnitIds.has(unit.id));
  return {
    toCharge: pending.length,
    unitCount: units.length,
    totalPiasters: plan
      ? pending.reduce((sum, unit) => sum + calculateMonthlyFee(plan, unit), 0)
      : 0,
  };
}

/** A new rate this many times the old one, or smaller by as much, is probably a typo. */
export const SUSPICIOUS_RATE_FACTOR = 3;

/**
 * What saving a new fee plan changes, to confirm before saving: the old and new rate and the
 * monthly total each gives. Null for a first plan or when nothing changes.
 */
export function feePlanChange(
  current: FeePlanInput | null,
  next: FeePlanInput,
  units: { areaSqm: number }[],
) {
  if (
    !current ||
    (current.method === next.method && current.amountPiasters === next.amountPiasters)
  ) {
    return null;
  }
  const total = (plan: FeePlanInput) =>
    units.reduce((sum, unit) => sum + calculateMonthlyFee(plan, unit), 0);
  const ratio =
    current.method === next.method && current.amountPiasters > 0
      ? next.amountPiasters / current.amountPiasters
      : null;
  return {
    current,
    next,
    currentTotalPiasters: total(current),
    nextTotalPiasters: total(next),
    /** How many times larger (or smaller) the new rate is, when it looks like a typo. */
    suspiciousFactor:
      ratio === null
        ? null
        : ratio >= SUSPICIOUS_RATE_FACTOR
          ? ratio
          : ratio <= 1 / SUSPICIOUS_RATE_FACTOR && ratio > 0
            ? 1 / ratio
            : null,
    grows: ratio === null ? null : ratio > 1,
  };
}
