import { DEFAULT_LOCALE, LOCALES, type Locale } from './locales';

// Members of the Arab League, by ISO 3166 code.
const ARABIC_SPEAKING_COUNTRIES = new Set([
  'AE',
  'BH',
  'DJ',
  'DZ',
  'EG',
  'IQ',
  'JO',
  'KM',
  'KW',
  'LB',
  'LY',
  'MA',
  'MR',
  'OM',
  'PS',
  'QA',
  'SA',
  'SD',
  'SO',
  'SY',
  'TN',
  'YE',
]);

type Signals = {
  /** The language the person picked before, from the locale cookie. */
  chosen?: string | null;
  /** The browser's Accept-Language header. */
  acceptLanguage?: string | null;
  /** Two-letter country of the request, from the host's geolocation header. */
  country?: string | null;
};

function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

type Preference = { language: string; quality: number };

function parsePreference(part: string): Preference | null {
  const [tag, ...params] = part.trim().split(';');
  if (!tag) {
    return null;
  }
  const qualityParam = params.find((param) => param.trim().startsWith('q='));
  const quality = qualityParam ? Number(qualityParam.trim().slice(2)) : 1;
  if (!Number.isFinite(quality) || quality <= 0) {
    return null;
  }
  return { language: tag.split('-')[0].toLowerCase(), quality };
}

/** The best supported language from an Accept-Language header, honouring its weights. */
export function localeFromAcceptLanguage(header: string): Locale | null {
  const preferences = header
    .split(',')
    .map(parsePreference)
    .filter((preference): preference is Preference => preference !== null)
    .sort((first, second) => second.quality - first.quality);
  const match = preferences.find((preference) => isLocale(preference.language));
  return match ? (match.language as Locale) : null;
}

function isArabicSpeaking(country: string) {
  return ARABIC_SPEAKING_COUNTRIES.has(country.toUpperCase());
}

export function localeFromCountry(country: string): Locale {
  return isArabicSpeaking(country) ? 'ar' : 'en';
}

/**
 * A past choice wins. In an Arabic-speaking country Arabic comes next, since phones there are
 * often set to English; elsewhere the browser's language, then the country, then Arabic.
 */
export function negotiateLocale({ chosen, acceptLanguage, country }: Signals): Locale {
  if (chosen && isLocale(chosen)) {
    return chosen;
  }
  if (country && isArabicSpeaking(country)) {
    return 'ar';
  }
  const fromBrowser = acceptLanguage ? localeFromAcceptLanguage(acceptLanguage) : null;
  if (fromBrowser) {
    return fromBrowser;
  }
  return country ? localeFromCountry(country) : DEFAULT_LOCALE;
}
