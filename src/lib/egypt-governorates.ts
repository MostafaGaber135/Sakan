import type { Coordinates } from '@/lib/chat-location';
import type { Locale } from '@/lib/i18n';

export type MapView = Coordinates & { zoom: number };

type Governorate = MapView & { id: string; en: string; ar: string };

/** The whole country, shown before a governorate or a point is chosen. */
export const EGYPT_VIEW: MapView = { latitude: 26.8, longitude: 30.8, zoom: 5 };

/** Each governorate's capital and a zoom that fits its towns. */
export const EGYPT_GOVERNORATES: readonly Governorate[] = [
  { id: 'cairo', en: 'Cairo', ar: 'القاهرة', latitude: 30.0444, longitude: 31.2357, zoom: 11 },
  { id: 'giza', en: 'Giza', ar: 'الجيزة', latitude: 30.0131, longitude: 31.2089, zoom: 11 },
  {
    id: 'alexandria',
    en: 'Alexandria',
    ar: 'الإسكندرية',
    latitude: 31.2001,
    longitude: 29.9187,
    zoom: 11,
  },
  {
    id: 'qalyubia',
    en: 'Qalyubia',
    ar: 'القليوبية',
    latitude: 30.466,
    longitude: 31.1848,
    zoom: 10,
  },
  { id: 'sharqia', en: 'Sharqia', ar: 'الشرقية', latitude: 30.5877, longitude: 31.502, zoom: 10 },
  {
    id: 'dakahlia',
    en: 'Dakahlia',
    ar: 'الدقهلية',
    latitude: 31.0409,
    longitude: 31.3785,
    zoom: 10,
  },
  { id: 'gharbia', en: 'Gharbia', ar: 'الغربية', latitude: 30.7865, longitude: 31.0004, zoom: 10 },
  { id: 'monufia', en: 'Monufia', ar: 'المنوفية', latitude: 30.5523, longitude: 31.009, zoom: 10 },
  { id: 'beheira', en: 'Beheira', ar: 'البحيرة', latitude: 31.0341, longitude: 30.4682, zoom: 9 },
  {
    id: 'kafr-el-sheikh',
    en: 'Kafr El Sheikh',
    ar: 'كفر الشيخ',
    latitude: 31.1107,
    longitude: 30.9388,
    zoom: 10,
  },
  { id: 'damietta', en: 'Damietta', ar: 'دمياط', latitude: 31.4165, longitude: 31.8133, zoom: 11 },
  {
    id: 'port-said',
    en: 'Port Said',
    ar: 'بورسعيد',
    latitude: 31.2653,
    longitude: 32.3019,
    zoom: 11,
  },
  {
    id: 'ismailia',
    en: 'Ismailia',
    ar: 'الإسماعيلية',
    latitude: 30.5965,
    longitude: 32.2715,
    zoom: 10,
  },
  { id: 'suez', en: 'Suez', ar: 'السويس', latitude: 29.9668, longitude: 32.5498, zoom: 11 },
  { id: 'faiyum', en: 'Faiyum', ar: 'الفيوم', latitude: 29.3084, longitude: 30.8428, zoom: 10 },
  {
    id: 'beni-suef',
    en: 'Beni Suef',
    ar: 'بني سويف',
    latitude: 29.0661,
    longitude: 31.0994,
    zoom: 10,
  },
  { id: 'minya', en: 'Minya', ar: 'المنيا', latitude: 28.1099, longitude: 30.7503, zoom: 9 },
  { id: 'asyut', en: 'Asyut', ar: 'أسيوط', latitude: 27.1809, longitude: 31.1837, zoom: 10 },
  { id: 'sohag', en: 'Sohag', ar: 'سوهاج', latitude: 26.5591, longitude: 31.6957, zoom: 10 },
  { id: 'qena', en: 'Qena', ar: 'قنا', latitude: 26.1551, longitude: 32.716, zoom: 10 },
  { id: 'luxor', en: 'Luxor', ar: 'الأقصر', latitude: 25.6872, longitude: 32.6396, zoom: 11 },
  { id: 'aswan', en: 'Aswan', ar: 'أسوان', latitude: 24.0889, longitude: 32.8998, zoom: 10 },
  {
    id: 'red-sea',
    en: 'Red Sea',
    ar: 'البحر الأحمر',
    latitude: 27.2579,
    longitude: 33.8116,
    zoom: 9,
  },
  {
    id: 'new-valley',
    en: 'New Valley',
    ar: 'الوادي الجديد',
    latitude: 25.439,
    longitude: 30.5586,
    zoom: 8,
  },
  { id: 'matrouh', en: 'Matrouh', ar: 'مطروح', latitude: 31.3543, longitude: 27.2373, zoom: 9 },
  {
    id: 'north-sinai',
    en: 'North Sinai',
    ar: 'شمال سيناء',
    latitude: 31.1316,
    longitude: 33.7984,
    zoom: 9,
  },
  {
    id: 'south-sinai',
    en: 'South Sinai',
    ar: 'جنوب سيناء',
    latitude: 28.2364,
    longitude: 33.6254,
    zoom: 8,
  },
];

export function governorateView(id: string): MapView | undefined {
  const governorate = EGYPT_GOVERNORATES.find((item) => item.id === id);
  return (
    governorate && {
      latitude: governorate.latitude,
      longitude: governorate.longitude,
      zoom: governorate.zoom,
    }
  );
}

/** The governorates in the reader's language, sorted the way they read them. */
export function governorateOptions(locale: Locale) {
  return EGYPT_GOVERNORATES.map((item) => ({ id: item.id, label: item[locale] })).sort((a, b) =>
    a.label.localeCompare(b.label, locale),
  );
}
