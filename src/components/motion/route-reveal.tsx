'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { PageReveal } from './page-reveal';

export function RouteReveal({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <PageReveal key={pathname}>{children}</PageReveal>;
}
