import { CAIRO_TIME_ZONE } from '@/lib/dates';
import { intlLocaleOf, type Locale } from '@/lib/i18n/locales';

const DEFAULT_FORMAT_LOCALE: Locale = 'en';

const formatters = new Map<Locale, Intl.DateTimeFormat>();

// 'en-US' keeps the English output exactly as it was before translations existed.
function partsFormatter(locale: Locale) {
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : intlLocaleOf(locale), {
      timeZone: CAIRO_TIME_ZONE,
      weekday: 'long',
      day: 'numeric',
      month: locale === 'en' ? 'short' : 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    formatters.set(locale, formatter);
  }
  return formatter;
}

type CairoParts = Record<Intl.DateTimeFormatPartTypes, string>;

const COMMAS: Record<Locale, string> = { en: ',', ar: '،' };

function cairoParts(date: Date, locale: Locale) {
  const parts = partsFormatter(locale).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value])) as CairoParts;
}

export function formatCairoDateTime(date: Date, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const parts = cairoParts(date, locale);
  return `${parts.day} ${parts.month} ${parts.year}${COMMAS[locale]} ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

export function formatCairoDate(date: Date, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const parts = cairoParts(date, locale);
  return `${parts.day} ${parts.month} ${parts.year}`;
}

export function formatCairoDayMonth(date: Date, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const parts = cairoParts(date, locale);
  return `${parts.day} ${parts.month}`;
}

export function formatCairoDayMonthTime(date: Date, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const parts = cairoParts(date, locale);
  return `${parts.day} ${parts.month}${COMMAS[locale]} ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

export function formatCairoTime(date: Date, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const parts = cairoParts(date, locale);
  return `${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

export function formatCairoLongDate(date: Date, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const parts = cairoParts(date, locale);
  return `${parts.weekday}${COMMAS[locale]} ${parts.day} ${parts.month} ${parts.year}`;
}

function monthName(month: number, locale: Locale) {
  const date = new Date(Date.UTC(2000, month - 1, 15));
  const name = locale === 'en' ? 'en-US' : intlLocaleOf(locale);
  return new Intl.DateTimeFormat(name, { month: 'long', timeZone: 'UTC' }).format(date);
}

export function formatPeriod(period: string, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const [year, month] = period.split('-').map(Number);
  return `${monthName(month, locale)} ${year}`;
}

export function formatPeriodMonth(period: string, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  return monthName(Number(period.split('-')[1]), locale);
}

const MORNING_ENDS_AT = 12;
const AFTERNOON_ENDS_AT = 17;

const GREETINGS: Record<Locale, { morning: string; afternoon: string; evening: string }> = {
  en: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' },
  ar: { morning: 'صباح الخير', afternoon: 'مساء الخير', evening: 'مساء الخير' },
};

function cairoHour(date: Date) {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: CAIRO_TIME_ZONE,
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(date);
  return Number(hour);
}

export function greetingFor(date: Date, locale: Locale = DEFAULT_FORMAT_LOCALE) {
  const hour = cairoHour(date);
  const greetings = GREETINGS[locale];
  if (hour < MORNING_ENDS_AT) {
    return greetings.morning;
  }
  return hour < AFTERNOON_ENDS_AT ? greetings.afternoon : greetings.evening;
}

const spreadsheetFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: CAIRO_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Excel and Sheets read "2026-11-14 16:16" as a sortable date. */
export function formatCairoSpreadsheetDateTime(date: Date) {
  const parts = Object.fromEntries(
    spreadsheetFormatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/**
 * A list in the reader's language: "Gas, Maintenance, Other" in English and "الغاز، والصيانة،
 * وأخرى" in Arabic. "and" joins the last two ("Mona and Hala", "منى وهالة"); "unit" only separates.
 */
export function formatList(
  items: readonly string[],
  locale: Locale = DEFAULT_FORMAT_LOCALE,
  type: 'and' | 'unit' = 'and',
) {
  return new Intl.ListFormat(intlLocaleOf(locale), {
    type: type === 'and' ? 'conjunction' : 'unit',
    style: 'long',
  }).format(items);
}
