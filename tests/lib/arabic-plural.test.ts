import { describe, expect, it } from 'vitest';
import {
  arabicCount,
  countedNoun,
  PEOPLE,
  UNITS,
  UNITS_GENITIVE,
  UNIT_NOUN,
} from '@/lib/i18n/dictionaries/ar/plural';
import { activity } from '@/lib/i18n/dictionaries/ar/activity';
import { community } from '@/lib/i18n/dictionaries/ar/community';
import { core } from '@/lib/i18n/dictionaries/ar/core';
import { dashboard } from '@/lib/i18n/dictionaries/ar/dashboard';
import { members } from '@/lib/i18n/dictionaries/ar/members';

describe('arabicCount', () => {
  it('uses the words for one and two, the plural for 3–10 and the singular from 11', () => {
    expect([1, 2, 5, 12].map((count) => arabicCount(count, UNITS))).toEqual([
      'وحدة واحدة',
      'وحدتان',
      '5 وحدات',
      '12 وحدة',
    ]);
  });

  it('counts zero with the plural', () => {
    expect(arabicCount(0, UNITS)).toBe('0 وحدات');
  });

  it('has genitive forms for after a preposition or a noun', () => {
    expect(arabicCount(2, UNITS_GENITIVE)).toBe('وحدتين');
    expect(arabicCount(2, PEOPLE)).toBe('شخصان');
  });
});

describe('countedNoun', () => {
  it('picks the noun that follows a number, as in "4 من 5 وحدات"', () => {
    expect([0, 1, 2, 5, 10, 11].map((count) => countedNoun(count, UNIT_NOUN))).toEqual([
      'وحدات',
      'وحدة',
      'وحدات',
      'وحدات',
      'وحدات',
      'وحدة',
    ]);
  });
});

describe('Arabic counted phrases', () => {
  it('agrees the noun with the total in "X of Y units"', () => {
    expect(dashboard.owingMeta(4, 5, 'نوفمبر')).toBe('4 من 5 وحدات · يشمل نوفمبر');
    expect(community.polls.row.votedOf(1, 5)).toBe('صوّتت 1 من 5 وحدات');
  });

  it('counts units, charges and people correctly', () => {
    expect(core.shell.unitCount(5)).toBe('5 وحدات');
    expect(activity.meta.unitsCharged(5)).toBe('صدرت مستحقات 5 وحدات');
    expect(activity.meta.unitsCharged(2)).toBe('صدرت مستحقات وحدتين');
    expect(members.description(2, 'العمارة')).toContain('لشخصين صلاحية');
    expect(members.description(5, 'العمارة')).toContain('لـ5 أشخاص صلاحية');
  });

  it('says how many more units the leading option needs', () => {
    expect(community.polls.results.majorityMissing(3, 5, 2)).toContain('إلى وحدتين أخريين');
  });

  it('does not say "yet" about a poll that has closed', () => {
    const closed = community.polls.results.majorityNotReached(3, 5);
    expect(closed).toBe('لم يحصل أي خيار على 3 من 5 وحدات، وانتهى التصويت دون أغلبية.');
  });
});

describe('poll turnout', () => {
  it('agrees the voted-units word with the total', () => {
    expect(
      `${community.polls.results.votedOf(1, 5)} ${community.polls.results.unitsVoted(5)}`,
    ).toBe('1 من 5 وحدات صوّتت');
  });
});
