import { describe, expect, it } from 'vitest';
import { localeFromAcceptLanguage, localeFromCountry, negotiateLocale } from '@/lib/i18n/negotiate';

describe('localeFromAcceptLanguage', () => {
  it('picks the highest-weighted supported language', () => {
    expect(localeFromAcceptLanguage('fr-FR,fr;q=0.9,en;q=0.8,ar;q=0.7')).toBe('en');
    expect(localeFromAcceptLanguage('en;q=0.4, ar-EG;q=0.9')).toBe('ar');
  });

  it('returns null when nothing is supported or the header is junk', () => {
    expect(localeFromAcceptLanguage('fr-FR,de;q=0.5')).toBeNull();
    expect(localeFromAcceptLanguage(';;;,q=x')).toBeNull();
    expect(localeFromAcceptLanguage('en;q=0')).toBeNull();
  });
});

describe('localeFromCountry', () => {
  it('uses Arabic for Arabic-speaking countries and English elsewhere', () => {
    expect(localeFromCountry('EG')).toBe('ar');
    expect(localeFromCountry('sa')).toBe('ar');
    expect(localeFromCountry('US')).toBe('en');
    expect(localeFromCountry('FR')).toBe('en');
  });
});

describe('negotiateLocale', () => {
  it('keeps a language the person picked, whatever else is known', () => {
    expect(negotiateLocale({ chosen: 'en', acceptLanguage: 'ar', country: 'EG' })).toBe('en');
  });

  it('ignores a tampered cookie', () => {
    expect(negotiateLocale({ chosen: 'xx', acceptLanguage: 'en-US' })).toBe('en');
  });

  it('uses Arabic in an Arabic-speaking country even when the browser is in English', () => {
    expect(negotiateLocale({ acceptLanguage: 'en-GB', country: 'EG' })).toBe('ar');
  });

  it('uses the browser language outside Arabic-speaking countries', () => {
    expect(negotiateLocale({ acceptLanguage: 'ar-EG', country: 'US' })).toBe('ar');
    expect(negotiateLocale({ acceptLanguage: 'en-US', country: 'DE' })).toBe('en');
  });

  it('falls back to the country when the browser language is not offered', () => {
    expect(negotiateLocale({ acceptLanguage: 'fr-FR', country: 'FR' })).toBe('en');
  });

  it('defaults to Arabic with nothing to go on', () => {
    expect(negotiateLocale({})).toBe('ar');
  });
});
