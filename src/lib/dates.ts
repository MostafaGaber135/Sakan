// Converts between UTC instants and Cairo wall-clock time, which is how users see every date.
// Use `fromCairoLocalTime`/`toCairoLocalInput` for datetime inputs and `cairoYearMonth` for periods.
import { MINUTES_PER_HOUR, MS_PER_MINUTE } from '@/lib/time';

export const CAIRO_TIME_ZONE = 'Africa/Cairo';

const LOCAL_INPUT_LENGTH = 'YYYY-MM-DDTHH:mm'.length;

const offsetFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CAIRO_TIME_ZONE,
  timeZoneName: 'longOffset',
});

const yearMonthFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CAIRO_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
});

function partOf(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) {
  return parts.find((part) => part.type === type)?.value;
}

function cairoOffsetMinutes(date: Date) {
  const name = partOf(offsetFormatter.formatToParts(date), 'timeZoneName') ?? 'GMT';
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!match) {
    return 0;
  }

  const sign = match[1] === '-' ? -1 : 1;
  return sign * (Number(match[2]) * MINUTES_PER_HOUR + Number(match[3]));
}

export function fromCairoLocalTime(value: string) {
  const asIfUtc = new Date(`${value}:00Z`);
  const offset = cairoOffsetMinutes(asIfUtc);
  return new Date(asIfUtc.getTime() - offset * MS_PER_MINUTE);
}

export function toCairoLocalInput(date: Date) {
  const shifted = new Date(date.getTime() + cairoOffsetMinutes(date) * MS_PER_MINUTE);
  return shifted.toISOString().slice(0, LOCAL_INPUT_LENGTH);
}

export function cairoYearMonth(date: Date) {
  const parts = yearMonthFormatter.formatToParts(date);
  return { year: partOf(parts, 'year'), month: partOf(parts, 'month') };
}

export function utcMidnight(isoDate: string) {
  return new Date(`${isoDate}T00:00:00Z`);
}

/** The calendar day in Cairo at `now`, e.g. for "today" in the date pickers. */
export function cairoToday(now = new Date()) {
  const [year, month, day] = toCairoLocalInput(now).slice(0, 10).split('-').map(Number);
  return { year, month, day };
}
