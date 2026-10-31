const CAIRO = 'Africa/Cairo';

function cairoOffsetMinutes(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CAIRO,
    timeZoneName: 'longOffset',
  }).formatToParts(date);

  const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!match) {
    return 0;
  }

  const sign = match[1] === '-' ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3]));
}

export function fromCairoLocalTime(value: string) {
  const asIfUtc = new Date(`${value}:00Z`);
  const offset = cairoOffsetMinutes(asIfUtc);
  return new Date(asIfUtc.getTime() - offset * 60_000);
}

export function toCairoLocalInput(date: Date) {
  const shifted = new Date(date.getTime() + cairoOffsetMinutes(date) * 60_000);
  return shifted.toISOString().slice(0, 16);
}