'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/lib/class-names';
import { activeNavKey, type NavGroup } from '@/lib/navigation';
import { ActiveIndicator } from '@/components/motion/active-indicator';
import { useDictionary } from '@/components/i18n/locale-provider';
import { DIRECTIONAL_NAV_KEYS, NAV_ICONS } from './nav-icons';

type SidebarProps = {
  groups: NavGroup[];
  roleLabel: string;
  workspaceSummary: string;
};

export function Sidebar({ groups, roleLabel, workspaceSummary }: SidebarProps) {
  const pathname = usePathname();
  const dictionary = useDictionary();
  const active = activeNavKey(
    pathname,
    groups.flatMap((group) => group.items),
  );

  return (
    <nav
      aria-label={dictionary.nav.workspace}
      className="sticky top-14 hidden h-[calc(100dvh-56px)] w-60 shrink-0 flex-col gap-0.5 overflow-y-auto border-e border-border bg-bg p-3 md:flex"
    >
      {groups.map((group, index) => (
        <div key={group.label ?? index} className="flex flex-col gap-0.5">
          {group.label && (
            <p className="px-2.5 pt-4 pb-1.5 text-xs font-medium text-text-3">{group.label}</p>
          )}
          {group.items.map((item) => {
            const Icon = NAV_ICONS[item.key];
            const isActive = item.key === active;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cx(
                  'relative isolate flex h-8.5 items-center gap-2.5 rounded-sm px-2.5 text-base font-medium no-underline transition-colors duration-150',
                  isActive ? 'text-text' : 'text-text-2 hover:bg-surface-2 hover:text-text',
                )}
              >
                {isActive && (
                  <ActiveIndicator
                    layoutId="sidebar-active"
                    className="inset-0 rounded-sm bg-surface shadow-[inset_0_0_0_1px_var(--border),var(--shadow-1)]"
                  />
                )}
                <Icon
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden
                  className={cx(
                    isActive ? 'text-accent' : 'text-text-3',
                    DIRECTIONAL_NAV_KEYS.has(item.key) && 'icon-flip',
                  )}
                />
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="ms-auto text-xs text-text-3 tabular-nums">{item.count}</span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
      <div className="mt-auto flex flex-col gap-0.5 px-2.5 pt-3 pb-1 text-xs text-text-3">
        <span>{dictionary.nav.signedInAs(roleLabel)}</span>
        <span>{workspaceSummary}</span>
      </div>
    </nav>
  );
}
