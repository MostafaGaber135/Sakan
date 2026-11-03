import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1.5 text-sm text-text-3">
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {index > 0 && (
            <ChevronRight size={14} strokeWidth={1.75} aria-hidden className="icon-flip" />
          )}
          {item.href ? (
            <Link href={item.href} className="text-text-3 no-underline hover:text-text">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page">{item.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  crumbs?: Crumb[];
  actions?: ReactNode;
};

export function PageHeader({ title, description, eyebrow, crumbs, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {eyebrow && <p className="mb-1 text-base text-text-2">{eyebrow}</p>}
        <h1 className="text-h1">{title}</h1>
        {description && <div className="mt-1 text-base text-text-2">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
