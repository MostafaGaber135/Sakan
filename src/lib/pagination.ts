export const PAGE_PARAM = 'page';
export const DEFAULT_PAGE_SIZE = 10;

export type Page<Item> = {
  items: Item[];
  page: number;
  pageCount: number;
  total: number;
  from: number;
  to: number;
};

export function parsePage(value: string | undefined) {
  const page = Number.parseInt(value ?? '', 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function paginate<Item>(
  items: readonly Item[],
  requestedPage: number,
  pageSize = DEFAULT_PAGE_SIZE,
): Page<Item> {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requestedPage), pageCount);
  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    items: pageItems,
    page,
    pageCount,
    total,
    from: total === 0 ? 0 : start + 1,
    to: start + pageItems.length,
  };
}
