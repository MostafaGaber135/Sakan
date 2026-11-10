'use client';

import { StaggerItem, StaggerList } from '@/components/motion/stagger-list';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Bell, ChevronRight, LayoutGrid, LogOut, Menu as MenuIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { activeNavKey, type NavGroup, type NavItem } from '@/lib/navigation';
import { HOME_PATH, NOTIFICATIONS_PATH, PROFILE_PATH } from '@/lib/paths';
import { signOutAction } from '@/server/actions/auth';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Avatar } from '@/components/ui/avatar';
import { Modal } from '@/components/ui/modal';
import { DIRECTIONAL_NAV_KEYS, NAV_ICONS } from './nav-icons';
import type { ShellUser } from './types';

type MobileNavProps = {
  tabs: NavItem[];
  moreGroups: NavGroup[];
  allItems: NavItem[];
  user: ShellUser;
};

const TAB_CLASSES =
  'flex min-h-11 flex-col items-center justify-center gap-[3px] text-2xs font-medium no-underline';

export function MobileNav({ tabs, moreGroups, allItems, user }: MobileNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const active = activeNavKey(pathname, allItems);
  const activeInTabs = tabs.some((tab) => tab.key === active);
  const dictionary = useDictionary();

  return (
    <>
      <nav
        aria-label={dictionary.nav.workspace}
        className="fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-5 border-t border-border bg-surface md:hidden"
      >
        {tabs.map((tab) => {
          const Icon = NAV_ICONS[tab.key];
          const isActive = tab.key === active;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={isActive ? 'page' : undefined}
              className={cx(TAB_CLASSES, isActive ? 'text-text' : 'text-text-3')}
            >
              <Icon
                size={22}
                strokeWidth={1.75}
                aria-hidden
                className={cx(
                  isActive && 'text-accent',
                  DIRECTIONAL_NAV_KEYS.has(tab.key) && 'icon-flip',
                )}
              />
              {tab.shortLabel}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          className={cx(TAB_CLASSES, !activeInTabs && active ? 'text-text' : 'text-text-3')}
        >
          <MenuIcon
            size={22}
            strokeWidth={1.75}
            aria-hidden
            className={!activeInTabs && active ? 'text-accent' : ''}
          />
          {dictionary.nav.more}
        </button>
      </nav>
      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title={dictionary.nav.more}>
        <MoreList
          groups={moreGroups}
          user={user}
          open={moreOpen}
          onNavigate={() => setMoreOpen(false)}
        />
      </Modal>
    </>
  );
}

function MoreRow({
  href,
  onNavigate,
  children,
}: {
  href: string;
  onNavigate: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="-mx-6 flex min-h-14 items-center gap-3 border-b border-border px-6 text-base text-text no-underline"
    >
      {children}
      <ChevronRight size={16} strokeWidth={1.75} aria-hidden className="icon-flip text-text-3" />
    </Link>
  );
}

function MoreList({
  groups,
  user,
  open,
  onNavigate,
}: {
  groups: NavGroup[];
  user: ShellUser;
  open: boolean;
  onNavigate: () => void;
}) {
  const dictionary = useDictionary();
  return (
    <StaggerList show={open} className="flex flex-col">
      {groups.map((group) => (
        <StaggerItem key={group.label ?? 'main'}>
          {group.label && (
            <p className="pt-4 pb-1 text-xs font-medium text-text-3">{group.label}</p>
          )}
          {group.items.map((item) => {
            const Icon = NAV_ICONS[item.key];
            return (
              <MoreRow key={item.key} href={item.href} onNavigate={onNavigate}>
                <Icon size={18} strokeWidth={1.75} aria-hidden className="text-text-3" />
                <span className="flex-1">{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="text-sm text-text-3 tabular-nums">{item.count}</span>
                )}
              </MoreRow>
            );
          })}
        </StaggerItem>
      ))}
      <StaggerItem>
        <p className="pt-4 pb-1 text-xs font-medium text-text-3">
          {dictionary.accountMenu.accountSection}
        </p>
        <MoreRow href={NOTIFICATIONS_PATH} onNavigate={onNavigate}>
          <Bell size={18} strokeWidth={1.75} aria-hidden className="text-text-3" />
          <span className="flex-1">{dictionary.notifications.title}</span>
          {user.unreadNotifications > 0 && (
            <span className="text-sm font-medium text-accent tabular-nums">
              {dictionary.notifications.newCount(user.unreadNotifications)}
            </span>
          )}
        </MoreRow>
        <MoreRow href={PROFILE_PATH} onNavigate={onNavigate}>
          <Avatar name={user.name} src={user.avatarUrl} size="sm" />
          <span className="flex-1">{dictionary.accountMenu.profile}</span>
        </MoreRow>
        <MoreRow href={HOME_PATH} onNavigate={onNavigate}>
          <LayoutGrid size={18} strokeWidth={1.75} aria-hidden className="text-text-3" />
          <span className="flex-1">{dictionary.accountMenu.switchWorkspace}</span>
        </MoreRow>
        <form action={signOutAction}>
          <button
            type="submit"
            className="-mx-6 flex min-h-14 w-[calc(100%+48px)] items-center gap-3 px-6 text-start text-base"
          >
            <LogOut size={18} strokeWidth={1.75} aria-hidden className="icon-flip text-text-3" />
            {dictionary.accountMenu.signOut}
          </button>
        </form>
      </StaggerItem>
    </StaggerList>
  );
}
