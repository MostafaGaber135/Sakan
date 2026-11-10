import Link from 'next/link';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { getDictionary } from '@/server/i18n';

export type QuickLink = { label: string; href: string; icon: LucideIcon; flip?: boolean };

export async function QuickLinksCard({ links }: { links: QuickLink[] }) {
  if (links.length === 0) {
    return null;
  }
  return (
    <Card>
      <CardHeader title={(await getDictionary()).dashboard.quickLinks} />
      <ul className="py-2">
        {links.map(({ label, href, icon: Icon, flip }) => (
          <li key={label}>
            <Link
              href={href}
              className="flex h-[34px] items-center gap-3 px-5 text-base text-text no-underline hover:bg-surface-2"
            >
              <Icon
                size={18}
                strokeWidth={1.75}
                aria-hidden
                className={flip ? 'icon-flip text-text-2' : 'text-text-2'}
              />
              <span className="flex-1">{label}</span>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                aria-hidden
                className="icon-flip text-text-3"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
