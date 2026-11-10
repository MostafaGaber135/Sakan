import { HOURS_PER_DAY, MINUTES_PER_HOUR, MS_PER_DAY } from '@/lib/time';

export type CalendarDay = { year: number; month: number; day: number };

export const WEEKDAY_LABELS = ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'] as const;

export const MONTH_SHORT_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DAYS_PER_WEEK = 7;
const WEEKS_SHOWN = 6;
const SATURDAY = 6;
const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR;

function utcDate({ year, month, day }: CalendarDay) {
  return new Date(Date.UTC(year, month - 1, day));
}

function toDay(date: Date): CalendarDay {
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function monthGrid(year: number, month: number) {
  const first = utcDate({ year, month, day: 1 });
  const offset = (first.getUTCDay() - SATURDAY + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  const start = new Date(first.getTime() - offset * MS_PER_DAY);

  return Array.from({ length: WEEKS_SHOWN * DAYS_PER_WEEK }, (_, index) => {
    const day = toDay(new Date(start.getTime() + index * MS_PER_DAY));
    return { ...day, inMonth: day.month === month };
  });
}

export function shiftMonth(year: number, month: number, by: number) {
  const shifted = new Date(Date.UTC(year, month - 1 + by, 1));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function toIsoDate({ year, month, day }: CalendarDay) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseIsoDate(value: string): CalendarDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function isSameDay(a: CalendarDay | null, b: CalendarDay | null) {
  return a !== null && b !== null && toIsoDate(a) === toIsoDate(b);
}

export function compareDays(a: CalendarDay, b: CalendarDay) {
  return toIsoDate(a).localeCompare(toIsoDate(b));
}

export function formatDayLabel(
  { year, month, day }: CalendarDay,
  months: readonly string[] = MONTH_SHORT_LABELS,
) {
  return `${day} ${months[month - 1]} ${year}`;
}

export function timeSlots(stepMinutes: number) {
  const slots: string[] = [];
  for (let minutes = 0; minutes < MINUTES_PER_DAY; minutes += stepMinutes) {
    slots.push(`${pad(Math.floor(minutes / MINUTES_PER_HOUR))}:${pad(minutes % MINUTES_PER_HOUR)}`);
  }
  return slots;
}

type DayPeriods = { am: string; pm: string };

export function formatTimeLabel(value: string, periods: DayPeriods = { am: 'AM', pm: 'PM' }) {
  const [hours, minutes] = value.split(':').map(Number);
  const period = hours < 12 ? periods.am : periods.pm;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${pad(minutes)} ${period}`;
}
