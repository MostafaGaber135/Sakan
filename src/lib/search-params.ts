// Reads list filters from a page's URL search params and builds links that change one of them.
// Filters live in the URL so a refresh, a shared link or the back button keeps them.
export type SearchParams = Record<string, string | string[] | undefined>;

export type SortDirection = 'asc' | 'desc';

export function firstParam(params: SearchParams, key: string) {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

export function oneOf<Value extends string>(
  value: string | undefined,
  allowed: readonly Value[],
  fallback: Value,
): Value {
  return allowed.find((option) => option === value) ?? fallback;
}

/** The current URL with some params set (or removed when the value is null or empty). */
export function withParams(
  pathname: string,
  current: SearchParams,
  changes: Record<string, string | null>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) {
      params.set(key, first);
    }
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Clicking the sorted column flips it; clicking another column sorts it ascending. */
export function nextSort<Column extends string>(
  column: Column,
  current: { sort: Column; direction: SortDirection },
) {
  if (current.sort !== column) {
    return { sort: column, direction: 'asc' as const };
  }
  return {
    sort: column,
    direction: current.direction === 'asc' ? ('desc' as const) : ('asc' as const),
  };
}
