type Forms = { one: string; two: string; few: string; many: string };

const FEW_MAX = 10;

/** Arabic counted nouns: one and two have their own words, 3–10 take the plural, 11+ the singular. */
export function arabicCount(value: number, forms: Forms) {
  if (value === 1) {
    return forms.one;
  }
  if (value === 2) {
    return forms.two;
  }
  return `${value} ${value >= 3 && value <= FEW_MAX ? forms.few : forms.many}`;
}

export const UNITS: Forms = { one: 'وحدة واحدة', two: 'وحدتان', few: 'وحدات', many: 'وحدة' };
export const BUILDINGS: Forms = { one: 'مبنى واحد', two: 'مبنيان', few: 'مبانٍ', many: 'مبنى' };
export const OCCUPANTS: Forms = { one: 'ساكن واحد', two: 'ساكنان', few: 'سكان', many: 'ساكنًا' };
export const DAYS: Forms = { one: 'يوم واحد', two: 'يومان', few: 'أيام', many: 'يومًا' };
export const PAYMENTS: Forms = { one: 'دفعة واحدة', two: 'دفعتان', few: 'دفعات', many: 'دفعة' };
export const VOTES: Forms = { one: 'صوت واحد', two: 'صوتان', few: 'أصوات', many: 'صوتًا' };
export const PAST_RESIDENTS: Forms = {
  one: 'ساكن سابق',
  two: 'ساكنان سابقان',
  few: 'سكان سابقين',
  many: 'ساكنًا سابقًا',
};
