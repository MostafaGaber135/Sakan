import type { Page } from '@/lib/pagination';
import { PaginationBar } from './pagination-bar';

type PaginationProps = {
  page: Pick<Page<unknown>, 'page' | 'pageCount' | 'total' | 'from' | 'to'>;
  hrefFor: (page: number) => string;
  noun?: string;
  /**
   * card: the footer of a card or table (TableWrap's footer, or last in a Card).
   * list: the footer of a phone's edge-to-edge list, shown on phones only.
   */
  placement?: 'card' | 'list';
};

const PLACEMENT = {
  card: undefined,
  list: '-mx-4 -mt-px border-y bg-surface md:hidden',
};

/** "Showing X–Y of Z" and the page links, always as the footer of what they count. */
export function Pagination({ page, hrefFor, noun = 'items', placement = 'card' }: PaginationProps) {
  if (page.total === 0) {
    return null;
  }
  return (
    <PaginationBar
      page={page.page}
      pageCount={page.pageCount}
      total={page.total}
      from={page.from}
      to={page.to}
      noun={noun}
      previousHref={page.page > 1 ? hrefFor(page.page - 1) : null}
      nextHref={page.page < page.pageCount ? hrefFor(page.page + 1) : null}
      className={PLACEMENT[placement]}
    />
  );
}
