import type { ReactNode } from 'react';
import Link from 'next/link';
import { PRIVACY_PATH } from '@/lib/paths';
import { Brand } from '@/components/shell/brand';
import { getDictionary } from '@/server/i18n';
import { AuthShowcase } from './auth-showcase';
import { RouteReveal } from '@/components/motion/route-reveal';

export async function AuthFrame({ children }: { children: ReactNode }) {
  const dictionary = await getDictionary();
  const brand = dictionary.common.brand;
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between px-6 py-5 md:px-8 md:py-6">
          <Brand name={brand} />
        </header>
        <main className="flex flex-1 items-start justify-center px-4 py-6 md:items-center">
          <div className="flex w-full max-w-100 flex-col gap-6">
            <RouteReveal>{children}</RouteReveal>
          </div>
        </main>
        <footer className="px-8 py-5 text-center text-xs text-text-3">
          © {new Date().getFullYear()} {brand} ·{' '}
          <Link href={PRIVACY_PATH} className="text-text-3 hover:text-text">
            {dictionary.privacy.link}
          </Link>
        </footer>
      </div>
      <AuthShowcase />
    </div>
  );
}
