import { isolate } from '@/lib/bidi';

type NamedUnit = { id: string; number: string; building: { name: string } };

function numberKey(number: string) {
  return number.trim().toLowerCase();
}

/**
 * Add the building when another building has the same number, so two "101"s can be told apart.
 * The building name is isolated: an English name keeps its order in Arabic text, and the reverse.
 */
export function unitLabels(units: NamedUnit[]) {
  const buildingsByNumber = new Map<string, Set<string>>();
  for (const unit of units) {
    const key = numberKey(unit.number);
    const buildings = buildingsByNumber.get(key) ?? new Set<string>();
    buildings.add(unit.building.name);
    buildingsByNumber.set(key, buildings);
  }

  return new Map(
    units.map((unit) => {
      const repeats = (buildingsByNumber.get(numberKey(unit.number))?.size ?? 0) > 1;
      return [unit.id, repeats ? `${unit.number} · ${isolate(unit.building.name)}` : unit.number];
    }),
  );
}

export function withUnitLabels<Unit extends NamedUnit>(units: Unit[]) {
  const labels = unitLabels(units);
  return units.map((unit) => ({ ...unit, label: labels.get(unit.id) ?? unit.number }));
}
