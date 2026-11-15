'use client';

import { useTransition } from 'react';
import { Check, Languages, LogOut, Monitor, Moon, Sun, User, type LucideIcon } from 'lucide-react';
import { PROFILE_PATH } from '@/lib/paths';
import { THEME_PREFERENCES, type ThemePreference } from '@/lib/theme';
import { LOCALE_NAMES, LOCALES, type Locale } from '@/lib/i18n';
import { signOutAction } from '@/server/actions/auth';
import { setLocaleAction } from '@/server/actions/locale';
import { pickTheme, useThemePreference } from './theme-store';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { Avatar } from '@/components/ui/avatar';
import { Menu, MenuButton, MenuLabel, MenuLink, MenuSeparator } from '@/components/ui/menu';
import type { ShellUser } from './types';

/** Dims the page while a language switch waits for the server (see globals.css). */
function showSwitching(on: boolean) {
  if (on) {
    document.documentElement.dataset.switching = 'language';
  } else {
    delete document.documentElement.dataset.switching;
  }
}

const THEME_ICONS: Record<ThemePreference, LucideIcon> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

function SelectedMark({ selected }: { selected: boolean }) {
  return selected ? (
    <Check size={16} strokeWidth={1.75} aria-hidden className="text-accent" />
  ) : null;
}

export function ProfileMenu({
  user,
  profileHref = PROFILE_PATH,
}: {
  user: ShellUser;
  profileHref?: string;
}) {
  const [, startTransition] = useTransition();
  const dictionary = useDictionary();
  const currentLocale = useLocale();
  const currentTheme = useThemePreference(user.theme);

  // The new text has to come from the server; until it does, the page shows it is switching.
  const switchLanguage = (locale: Locale) => {
    if (locale === currentLocale) {
      return;
    }
    showSwitching(true);
    startTransition(async () => {
      try {
        await setLocaleAction(locale);
      } finally {
        showSwitching(false);
      }
    });
  };

  return (
    <Menu
      align="end"
      className="w-70"
      trigger={(triggerProps) => (
        <button
          type="button"
          aria-label={dictionary.accountMenu.open}
          {...triggerProps}
          className="rounded-full"
        >
          <Avatar name={user.name} src={user.avatarUrl} />
        </button>
      )}
    >
      <div className="flex items-center gap-3 px-2.5 py-2">
        <Avatar name={user.name} src={user.avatarUrl} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-text-3">
            <span className="latin-digits">{user.email}</span>
          </p>
        </div>
      </div>
      <MenuSeparator />
      <MenuLink href={profileHref} icon={User}>
        {dictionary.accountMenu.profile}
      </MenuLink>
      <MenuSeparator />
      <MenuLabel>{dictionary.accountMenu.theme}</MenuLabel>
      {THEME_PREFERENCES.map((theme) => (
        <MenuButton
          key={theme}
          icon={THEME_ICONS[theme]}
          aria-checked={currentTheme === theme}
          role="menuitemradio"
          onClick={() => {
            pickTheme(theme);
          }}
        >
          <span className="flex-1">{dictionary.theme[theme]}</span>
          <SelectedMark selected={currentTheme === theme} />
        </MenuButton>
      ))}
      <MenuSeparator />
      <MenuLabel>{dictionary.accountMenu.language}</MenuLabel>
      {LOCALES.map((locale) => (
        <MenuButton
          key={locale}
          icon={Languages}
          aria-checked={currentLocale === locale}
          role="menuitemradio"
          lang={locale}
          onClick={() => switchLanguage(locale)}
        >
          <span className="flex-1">{LOCALE_NAMES[locale]}</span>
          <SelectedMark selected={currentLocale === locale} />
        </MenuButton>
      ))}
      <MenuSeparator />
      <form action={signOutAction}>
        <MenuButton type="submit" icon={LogOut} flip>
          {dictionary.accountMenu.signOut}
        </MenuButton>
      </form>
    </Menu>
  );
}
