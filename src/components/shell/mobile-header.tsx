import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { getDictionary } from '@/server/i18n';
import { SakaiLauncher } from '@/components/assistant/sakai-assistant';

type MobileHeaderProps = {
  title: ReactNode;
  backHref?: string;
  action?: ReactNode;
};

export async function MobileHeader({ title, backHref, action }: MobileHeaderProps) {
  const dictionary = await getDictionary();
  return (
    <header className="sticky top-0 z-20 -mx-4 -mt-4 mb-0 flex min-h-14 items-center gap-1 border-b border-border bg-surface ps-2 pe-3 md:hidden">
      {backHref ? (
        <Link
          href={backHref}
          aria-label={dictionary.common.back}
          className="grid size-11 place-items-center rounded-sm text-text-2"
        >
          <ArrowLeft size={22} strokeWidth={2} aria-hidden className="icon-flip" />
        </Link>
      ) : (
        <span className="w-2" />
      )}
      <h1 className="min-w-0 flex-1 truncate text-mobile-title">{title}</h1>
      {action}
      <SakaiLauncher placement="header" />
    </header>
  );
}
