import { describe, expect, it } from 'vitest';
import { balanceStatus, balanceWord } from '@/lib/balances';
import { cairoYearMonth, utcMidnight } from '@/lib/dates';
import {
  daysUntilExpiry,
  INVITATION_TTL_DAYS,
  invitationExpiry,
  isInvitationUsable,
} from '@/lib/invitations';
import { RATE_LIMITS, rateLimitCheck } from '@/lib/rate-limits';
import { peopleHave, pluralize, shortPlaceName, toSingleLine } from '@/lib/text';
import { MS_PER_DAY, SECONDS_PER_DAY, SECONDS_PER_HOUR } from '@/lib/time';

describe('time units', () => {
  it('derives larger units from smaller ones', () => {
    expect(SECONDS_PER_HOUR).toBe(3600);
    expect(SECONDS_PER_DAY).toBe(86_400);
    expect(MS_PER_DAY).toBe(86_400_000);
  });
});

describe('pluralize', () => {
  it('uses the singular only for exactly one', () => {
    expect(pluralize(1, 'minute')).toBe('1 minute');
    expect(pluralize(0, 'minute')).toBe('0 minutes');
    expect(pluralize(7, 'day')).toBe('7 days');
  });
});

describe('toSingleLine', () => {
  it('joins lines and trims the ends', () => {
    expect(toSingleLine('  Nile\r\nTower\n ')).toBe('Nile Tower');
  });
});

describe('rateLimitCheck', () => {
  it.each([
    ['signInByIp', '1.2.3.4', 'sign-in:ip:1.2.3.4'],
    ['signInByEmail', 'a@test.com', 'sign-in:email:a@test.com'],
    ['signUp', '1.2.3.4', 'sign-up:ip:1.2.3.4'],
    ['passwordResetByIp', '1.2.3.4', 'password-reset:ip:1.2.3.4'],
    ['passwordResetByEmail', 'a@test.com', 'password-reset:email:a@test.com'],
    ['passwordCheck', 'user1', 'password-check:user:user1'],
    ['changeEmail', 'user1', 'change-email:user:user1'],
    ['invite', 'user1', 'invite:user:user1'],
    ['upload', 'user1', 'upload:user:user1'],
  ] as const)('keeps the stored key of %s', (name, subject, key) => {
    expect(rateLimitCheck(name, subject)).toEqual({ key, rule: RATE_LIMITS[name] });
  });

  it('keeps the sign-in limits at 10 attempts per 10 minutes', () => {
    expect(RATE_LIMITS.signInByIp).toEqual({ limit: 10, windowSeconds: 600 });
    expect(RATE_LIMITS.signInByEmail).toEqual({ limit: 10, windowSeconds: 600 });
  });
});

describe('invitations', () => {
  const now = new Date('2026-11-01T10:00:00Z');

  it('expires an invitation after the TTL', () => {
    expect(invitationExpiry(now).getTime() - now.getTime()).toBe(INVITATION_TTL_DAYS * MS_PER_DAY);
  });

  it('is usable only while pending and not expired', () => {
    const later = new Date('2026-11-02T10:00:00Z');
    const earlier = new Date('2026-10-31T10:00:00Z');

    expect(isInvitationUsable({ acceptedAt: null, expiresAt: later }, now)).toBe(true);
    expect(isInvitationUsable({ acceptedAt: null, expiresAt: earlier }, now)).toBe(false);
    expect(isInvitationUsable({ acceptedAt: earlier, expiresAt: later }, now)).toBe(false);
  });
});

describe('Cairo dates', () => {
  it('reads the month in Cairo, not in UTC', () => {
    expect(cairoYearMonth(new Date('2026-10-31T23:30:00Z'))).toEqual({ year: '2026', month: '11' });
  });

  it('turns a calendar date into its UTC midnight', () => {
    expect(utcMidnight('2026-11-05').toISOString()).toBe('2026-11-05T00:00:00.000Z');
  });
});

describe('daysUntilExpiry', () => {
  const now = new Date('2026-10-31T12:00:00Z');

  it('rounds partial days up and never goes below zero', () => {
    expect(daysUntilExpiry(new Date('2026-11-03T10:00:00Z'), now)).toBe(3);
    expect(daysUntilExpiry(new Date('2026-10-30T10:00:00Z'), now)).toBe(0);
  });
});

describe('place and people wording', () => {
  it('shortens a workspace name to its first part', () => {
    expect(shortPlaceName('Nile Tower, Zamalek')).toBe('Nile Tower');
    expect(shortPlaceName('Palm Residence')).toBe('Palm Residence');
  });

  it('agrees with the count', () => {
    expect(peopleHave(1)).toBe('1 person has');
    expect(peopleHave(16)).toBe('16 people have');
  });
});

describe('balance words', () => {
  it('names owed, paid-up and credit balances', () => {
    expect([1, 0, -1].map(balanceWord)).toEqual(['owes', 'paid up', 'credit']);
    expect(balanceStatus(-5)).toBe('credit');
  });
});
