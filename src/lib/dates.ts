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

export function cairoToday(now = new Date()) {
  const [year, month, day] = toCairoLocalInput(now).slice(0, 10).split('-').map(Number);
  return { year, month, day };
}

/** The Cairo calendar day an instant falls on, as YYYY-MM-DD. */
export function cairoDateOf(instant: Date) {
  return toCairoLocalInput(instant).slice(0, 10);
}

const STEP_MS = 15 * MS_PER_MINUTE;
const SEARCH_FROM_HOURS = 4;

/**
 * The first instant of a Cairo calendar day. Usually local midnight, but when daylight saving time
 * starts at midnight that hour does not exist, so the day starts at 01:00. Searches forward in
 * quarter hours from a moment that is still the day before in every offset Cairo uses.
 */
export function startOfCairoDay(isoDate: string) {
  const asIfUtc = Date.parse(`${isoDate}T00:00:00Z`);
  for (
    let at = asIfUtc - SEARCH_FROM_HOURS * MINUTES_PER_HOUR * MS_PER_MINUTE;
    at <= asIfUtc + SEARCH_FROM_HOURS * MINUTES_PER_HOUR * MS_PER_MINUTE;
    at += STEP_MS
  ) {
    if (cairoDateOf(new Date(at)) === isoDate) {
      return new Date(at);
    }
  }
  throw new Error(`No start found for ${isoDate} in Cairo.`);
}

/** The first instant of the Cairo day after the one this instant falls on. */
export function startOfNextCairoDay(instant: Date) {
  const [year, month, day] = cairoDateOf(instant).split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  return startOfCairoDay(next);
}
