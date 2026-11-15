type NamedUnit = { id: string; number: string; building: { name: string } };

function numberKey(number: string) {
  return number.trim().toLowerCase();
}

/**
 * How each unit is named in a list: its number, plus its building when another building has a
 * unit with the same number, so "101" in two buildings can be told apart.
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
      return [unit.id, repeats ? `${unit.number} · ${unit.building.name}` : unit.number];
    }),
  );
}

export function withUnitLabels<Unit extends NamedUnit>(units: Unit[]) {
  const labels = unitLabels(units);
  return units.map((unit) => ({ ...unit, label: labels.get(unit.id) ?? unit.number }));
}
