// Small text helpers for user-facing messages and email bodies.
// `pluralize(3, 'minute')` gives "3 minutes"; `toSingleLine` stops user input from breaking a line.
export function pluralize(count: number, unit: string) {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

export function toSingleLine(value: string) {
  return value.replace(/[\r\n]+/g, ' ').trim();
}
