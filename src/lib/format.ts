import { CAIRO_TIME_ZONE } from '@/lib/dates';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const dateTimeParts = new Intl.DateTimeFormat('en-US', {
  timeZone: CAIRO_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

type CairoParts = Record<Intl.DateTimeFormatPartTypes, string>;

function cairoParts(date: Date) {
  const entries = dateTimeParts.formatToParts(date).map((part) => [part.type, part.value]);
  return Object.fromEntries(entries) as CairoParts;
}

export function formatCairoDateTime(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

export function formatCairoDate(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month} ${parts.year}`;
}

export function formatCairoDayMonth(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month}`;
}

export function formatCairoDayMonthTime(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month}, ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

export function formatCairoTime(date: Date) {
  const parts = cairoParts(date);
  return `${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

export function formatCairoLongDate(date: Date) {
  const parts = cairoParts(date);
  return `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}`;
}

export function formatPeriod(period: string) {
  const [year, month] = period.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatPeriodMonth(period: string) {
  const month = Number(period.split('-')[1]);
  return MONTH_NAMES[month - 1];
}

export function greetingFor(date: Date) {
  const parts = cairoParts(date);
  const hour = (Number(parts.hour) % 12) + (parts.dayPeriod === 'PM' ? 12 : 0);
  if (hour < 12) {
    return 'Good morning';
  }
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}
