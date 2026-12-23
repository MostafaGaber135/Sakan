import { describe, expect, it } from 'vitest';
import * as content from '@/server/demo/data';
import { DEMO_PEOPLE } from '@/lib/demo';
import { en } from '@/lib/i18n/dictionaries/en';

/** Arabic, Arabic Supplement, Arabic Extended-A and both presentation-form blocks. */
const ARABIC_LETTERS = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

type Pair = { ar: string; en: string; path: string };

function isPair(value: unknown): value is { ar: string; en: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { ar?: unknown }).ar === 'string' &&
    typeof (value as { en?: unknown }).en === 'string'
  );
}

/** Every two-language text in a value, wherever it is nested, with where it was found. */
function pairsIn(value: unknown, path: string, found: Pair[] = []): Pair[] {
  if (isPair(value)) {
    found.push({ ar: value.ar, en: value.en, path });
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => pairsIn(item, `${path}[${index}]`, found));
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      pairsIn(item, `${path}.${key}`, found);
    }
  }
  return found;
}

const pairs = [
  ...pairsIn(content, 'data'),
  ...pairsIn(DEMO_PEOPLE, 'people'),
  ...pairsIn([content.PAYMENT_DESCRIPTION.months(3)], 'payment'),
];

/** Every string in a value, for the English dictionary. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).flatMap(stringsIn);
  }
  return [];
}

describe('the demo content', () => {
  it('has every visible text in both languages', () => {
    expect(pairs.length).toBeGreaterThan(80);
    const missing = pairs.filter(({ ar, en: english }) => !ar !== !english);
    expect(missing.map(({ path }) => path)).toEqual([]);
  });

  it('has no Arabic letters anywhere in the English demo data', () => {
    const arabic = pairs.filter(({ en: english }) => ARABIC_LETTERS.test(english));
    expect(arabic.map(({ path, en: english }) => `${path}: ${english}`)).toEqual([]);
  });

  it('has no Arabic letters in the English demo banner, buttons or assistant answers', () => {
    const arabic = stringsIn(en.demo).filter((text) => ARABIC_LETTERS.test(text));
    expect(arabic).toEqual([]);
  });

  it('has Arabic on the Arabic side, so the two were not swapped', () => {
    const notArabic = pairs.filter(
      ({ ar }) => ar && !ARABIC_LETTERS.test(ar) && !/^[\d\s]+$/.test(ar),
    );
    expect(notArabic.map(({ path, ar }) => `${path}: ${ar}`)).toEqual([]);
  });
});
