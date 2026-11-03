// Sorting and totalling the units table, driven by the page's URL.
// Pure functions over rows the units page has already loaded.
import { firstParam, oneOf, type SearchParams, type SortDirection } from '@/lib/search-params';

const UNIT_SORTS = ['unit', 'area', 'balance'] as const;
const DIRECTIONS = ['asc', 'desc'] as const;

export type UnitSort = (typeof UNIT_SORTS)[number];

export type UnitListQuery = {
  buildingId: string | null;
  selectedUnitId: string | null;
  sort: UnitSort;
  direction: SortDirection;
};

type SortableUnit = { number: string; areaSqm: number; occupants: number; balance: number };

export function parseUnitListQuery(params: SearchParams): UnitListQuery {
  return {
    buildingId: firstParam(params, 'building') ?? null,
    selectedUnitId: firstParam(params, 'unit') ?? null,
    sort: oneOf(firstParam(params, 'sort'), UNIT_SORTS, 'unit'),
    direction: oneOf(firstParam(params, 'dir'), DIRECTIONS, 'asc'),
  };
}

function compareUnits(a: SortableUnit, b: SortableUnit, sort: UnitSort) {
  if (sort === 'area') {
    return a.areaSqm - b.areaSqm;
  }
  if (sort === 'balance') {
    return a.balance - b.balance;
  }
  return a.number.localeCompare(b.number, 'en', { numeric: true });
}

export function sortUnits<Unit extends SortableUnit>(
  units: Unit[],
  sort: UnitSort,
  direction: SortDirection,
) {
  return [...units].sort((a, b) => {
    const order = compareUnits(a, b, sort);
    return direction === 'asc' ? order : -order;
  });
}

/** Totals for the table footer; only positive balances count as owed. */
export function unitTotals(units: SortableUnit[]) {
  return units.reduce(
    (totals, unit) => ({
      count: totals.count + 1,
      areaSqm: totals.areaSqm + unit.areaSqm,
      occupants: totals.occupants + unit.occupants,
      owedPiasters: totals.owedPiasters + Math.max(0, unit.balance),
    }),
    { count: 0, areaSqm: 0, occupants: 0, owedPiasters: 0 },
  );
}
