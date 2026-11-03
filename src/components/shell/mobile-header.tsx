import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

type MobileHeaderProps = {
  title: ReactNode;
  backHref?: string;
  action?: ReactNode;
};

// The 56px bar each mobile screen starts with: optional back arrow, title, one action.
export function MobileHeader({ title, backHref, action }: MobileHeaderProps) {
  return (
    <header className="sticky top-0 z-20 -mx-4 -mt-4 mb-0 flex min-h-14 items-center gap-1 border-b border-border bg-surface ps-2 pe-3 md:hidden">
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Back"
          className="grid size-11 place-items-center rounded-sm text-text-2"
        >
          <ArrowLeft size={20} strokeWidth={1.75} aria-hidden className="icon-flip" />
        </Link>
      ) : (
        <span className="w-2" />
      )}
      <h1 className="min-w-0 flex-1 truncate text-mobile-title">{title}</h1>
      {action}
    </header>
  );
}
