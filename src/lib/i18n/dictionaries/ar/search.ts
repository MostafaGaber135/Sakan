import type { search as englishSearch } from '../en/search';

export const search: typeof englishSearch = {
  title: 'بحث',
  resultsFor: (query) => `نتائج البحث عن «${query}»`,
  minLength: (count) =>
    `اكتب ${count} أحرف على الأقل للبحث في الوحدات والأشخاص والطلبات والإعلانات والتصويتات.`,
  nothingMatches: (query) => `لا توجد نتائج لـ «${query}»`,
  emptyBody: 'جرّب رقم وحدة أو جزءًا من اسم أو كلمة من العنوان.',
  units: 'الوحدات',
  unitMeta: (building, floor) => `${building} · الدور ${floor}`,
  people: 'الأشخاص',
  requests: 'طلبات الصيانة',
  announcements: 'الإعلانات',
  polls: 'التصويتات',
  pollCloses: (date) => `ينتهي ${date}`,
};
