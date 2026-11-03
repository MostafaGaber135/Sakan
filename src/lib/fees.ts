// Previews of monthly fees before anyone saves or charges: what a fee plan adds up to across
// the units, and which units a period would still charge. Same maths as the ledger service.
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

/** Units not yet charged for the period and what charging them would add up to. */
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
