import { describe, expect, it } from 'vitest';
import { ar } from '@/lib/i18n/dictionaries/ar';
import { en } from '@/lib/i18n/dictionaries/en';
import { DEFAULT_LOCALE, dictionaryFor, directionOf, parseLocale } from '@/lib/i18n';
import { formatCairoDate, formatPeriod, greetingFor } from '@/lib/format';
import { sidebarGroups } from '@/lib/navigation';

type Tree = { [key: string]: unknown };

function keyPaths(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    value && typeof value === 'object'
      ? keyPaths(value as Tree, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe('locales', () => {
  it('defaults to Arabic and ignores unknown values', () => {
    expect(DEFAULT_LOCALE).toBe('ar');
    expect(parseLocale(undefined)).toBe('ar');
    expect(parseLocale('fr')).toBe('ar');
    expect(parseLocale('en')).toBe('en');
  });

  it('writes Arabic right to left', () => {
    expect(directionOf('ar')).toBe('rtl');
    expect(directionOf('en')).toBe('ltr');
  });
});

describe('dictionaries', () => {
  it('Arabic has every key English has, and nothing left empty', () => {
    expect(keyPaths(ar)).toEqual(keyPaths(en));
    const valueAt = (tree: Tree, path: string) =>
      path.split('.').reduce<unknown>((node, key) => (node as Tree)[key], tree);
    const isBlank = (value: unknown) => typeof value === 'string' && value.trim() === '';
    // Some English entries are blank on purpose (an "all" filter adds no words); only flag
    // Arabic left blank where English has text.
    const empty = keyPaths(ar).filter(
      (path) => isBlank(valueAt(ar, path)) && !isBlank(valueAt(en, path)),
    );
    expect(empty).toEqual([]);
  });

  it('fills in counts and names', () => {
    expect(dictionaryFor('ar').shell.unitCount(2)).toBe('وحدتان');
    expect(dictionaryFor('en').shell.unitCount(1)).toBe('1 unit');
    expect(dictionaryFor('ar').notifications.unreadCount(3)).toBe('3 غير مقروء');
  });
});

describe('Arabic dates', () => {
  const NOVEMBER_10_MORNING = new Date('2026-11-10T07:00:00Z');

  it('uses Arabic month names with Latin digits', () => {
    expect(formatCairoDate(NOVEMBER_10_MORNING, 'ar')).toBe('10 نوفمبر 2026');
    expect(formatPeriod('2026-11', 'ar')).toBe('نوفمبر 2026');
  });

  it('keeps the English output unchanged by default', () => {
    expect(formatCairoDate(NOVEMBER_10_MORNING)).toBe('10 Nov 2026');
    expect(formatPeriod('2026-11')).toBe('November 2026');
  });

  it('greets in Cairo time', () => {
    expect(greetingFor(NOVEMBER_10_MORNING, 'ar')).toBe('صباح الخير');
    expect(greetingFor(new Date('2026-11-10T18:00:00Z'), 'en')).toBe('Good evening');
  });
});

describe('navigation in Arabic', () => {
  it('labels groups and items from the dictionary', () => {
    const groups = sidebarGroups({ workspaceId: 'ws', role: 'ADMIN', dictionary: ar });
    expect(groups.map((group) => group.label)).toEqual([
      undefined,
      'العقار',
      'الحسابات',
      'المجتمع',
      'الإدارة',
    ]);
    expect(groups[1].items.map((item) => item.label)).toEqual(['الأعضاء', 'الوحدات']);
  });
});
