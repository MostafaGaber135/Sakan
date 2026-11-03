export function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function toSingleLine(value: string) {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function shortPlaceName(name: string) {
  return name.split(',')[0].trim();
}

export function peopleHave(count: number) {
  return count === 1 ? '1 person has' : `${count} people have`;
}
