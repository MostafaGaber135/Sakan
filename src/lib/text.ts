// Small text helpers for user-facing messages and email bodies.
// `pluralize(3, 'minute')` gives "3 minutes"; `toSingleLine` stops user input from breaking a line.
export function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function toSingleLine(value: string) {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

/** "Nile Tower, Zamalek" → "Nile Tower": the part before the first comma. */
export function shortPlaceName(name: string) {
  return name.split(',')[0].trim();
}

/** "1 person has" / "16 people have" */
export function peopleHave(count: number) {
  return count === 1 ? '1 person has' : `${count} people have`;
}
