import type { Page } from '@/lib/pagination';
import { PaginationBar } from './pagination-bar';

type PaginationProps = {
  page: Pick<Page<unknown>, 'page' | 'pageCount' | 'total' | 'from' | 'to'>;
  hrefFor: (page: number) => string;
  noun?: string;
  className?: string;
};

export function Pagination({ page, hrefFor, noun = 'items', className }: PaginationProps) {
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
      className={className}
    />
  );
}
