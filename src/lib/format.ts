// Formats dates the way every Sakan screen shows them: always in Cairo time, English month names.
// Use one helper per shape so a date never looks different on two screens.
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

/** "31 Oct 2026, 7:30 PM" */
export function formatCairoDateTime(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

/** "31 Oct 2026" */
export function formatCairoDate(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month} ${parts.year}`;
}

/** "31 Oct" */
export function formatCairoDayMonth(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month}`;
}

/** "31 Oct, 8:20 AM" */
export function formatCairoDayMonthTime(date: Date) {
  const parts = cairoParts(date);
  return `${parts.day} ${parts.month}, ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

/** "7:30 PM" */
export function formatCairoTime(date: Date) {
  const parts = cairoParts(date);
  return `${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

/** "Saturday, 31 Oct 2026" */
export function formatCairoLongDate(date: Date) {
  const parts = cairoParts(date);
  return `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}`;
}

/** "2026-11" → "November 2026" */
export function formatPeriod(period: string) {
  const [year, month] = period.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** "2026-11" → "November" */
export function formatPeriodMonth(period: string) {
  const month = Number(period.split('-')[1]);
  return MONTH_NAMES[month - 1];
}

/** The part of the day in Cairo, for "Good evening, Mostafa". */
export function greetingFor(date: Date) {
  const parts = cairoParts(date);
  const hour = (Number(parts.hour) % 12) + (parts.dayPeriod === 'PM' ? 12 : 0);
  if (hour < 12) {
    return 'Good morning';
  }
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}
