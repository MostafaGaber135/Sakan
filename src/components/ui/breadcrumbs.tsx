'use client';

import Link from 'next/link';
import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import { useDictionary } from '@/components/i18n/locale-provider';

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const label = useDictionary().status.breadcrumb;
  return (
    <nav aria-label={label} className="mb-1 flex items-center gap-1.5 text-sm text-text-3">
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
