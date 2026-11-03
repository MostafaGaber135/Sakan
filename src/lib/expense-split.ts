// How a shared bill is divided between units: the weight of each unit per split method, the
// shares themselves, and a check that explains a stored share. The server and the live preview
// both call these, so the preview always matches the ledger.
import type { SplitMethod } from '@/generated/prisma/client';
import { splitAmount } from '@/lib/money';

export type SplittableUnit = { id: string; areaSqm: number; occupants: number };

export function splitWeight(method: SplitMethod, unit: SplittableUnit) {
  switch (method) {
    case 'EQUAL':
      return 1;
    case 'BY_AREA':
      return unit.areaSqm;
    case 'BY_OCCUPANTS':
      return unit.occupants;
  }
}

/** Each unit's share in piasters, in the units' order; null when nothing can carry the bill. */
export function splitShares(amountPiasters: number, method: SplitMethod, units: SplittableUnit[]) {
  const weights = units.map((unit) => splitWeight(method, unit));
  if (units.length === 0 || amountPiasters <= 0 || weights.every((weight) => weight === 0)) {
    return null;
  }
  return splitAmount(amountPiasters, weights);
}

/**
 * Why a unit was charged what it was: its weight out of the total, but only when splitting the
 * bill again with today's units gives the same share, so a changed unit never shows a wrong basis.
 */
export function explainShare(
  bill: { amountPiasters: number; splitMethod: SplitMethod },
  units: SplittableUnit[],
  unitId: string,
  storedShare: number,
) {
  const index = units.findIndex((unit) => unit.id === unitId);
  const shares = splitShares(bill.amountPiasters, bill.splitMethod, units);
  if (index === -1 || !shares || shares[index] !== storedShare) {
    return null;
  }
  return {
    weight: splitWeight(bill.splitMethod, units[index]),
    totalWeight: units.reduce((sum, unit) => sum + splitWeight(bill.splitMethod, unit), 0),
  };
}
