'use client';

import { useTransition } from 'react';
import { Check, LogOut, Monitor, Moon, Sun, User, type LucideIcon } from 'lucide-react';
import { PROFILE_PATH } from '@/lib/paths';
import { THEME_LABELS, THEME_PREFERENCES, type ThemePreference } from '@/lib/theme';
import { signOutAction } from '@/server/actions/auth';
import { setThemeAction } from '@/server/actions/theme';
import { Avatar } from '@/components/ui/avatar';
import { Menu, MenuButton, MenuLabel, MenuLink, MenuSeparator } from '@/components/ui/menu';
import type { ShellUser } from './types';

const THEME_ICONS: Record<ThemePreference, LucideIcon> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

export function ProfileMenu({
  user,
  profileHref = PROFILE_PATH,
}: {
  user: ShellUser;
  profileHref?: string;
}) {
  const [, startTransition] = useTransition();

  return (
    <Menu
      align="end"
      className="w-70"
      trigger={(triggerProps) => (
        <button type="button" aria-label="Account menu" {...triggerProps} className="rounded-full">
          <Avatar name={user.name} src={user.avatarUrl} />
        </button>
      )}
    >
      <div className="flex items-center gap-3 px-2.5 py-2">
        <Avatar name={user.name} src={user.avatarUrl} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-text-3">{user.email}</p>
        </div>
      </div>
      <MenuSeparator />
      <MenuLink href={profileHref} icon={User}>
        Profile and security
      </MenuLink>
      <MenuSeparator />
      <MenuLabel>Theme</MenuLabel>
      {THEME_PREFERENCES.map((theme) => (
        <MenuButton
          key={theme}
          icon={THEME_ICONS[theme]}
          aria-checked={user.theme === theme}
          role="menuitemradio"
          onClick={() => startTransition(() => setThemeAction(theme))}
        >
          <span className="flex-1">{THEME_LABELS[theme]}</span>
          {user.theme === theme && (
            <Check size={16} strokeWidth={1.75} aria-hidden className="text-accent" />
          )}
        </MenuButton>
      ))}
      <MenuSeparator />
      <form action={signOutAction}>
        <MenuButton type="submit" icon={LogOut} flip>
          Sign out
        </MenuButton>
      </form>
    </Menu>
  );
}
