import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatCairoDayMonthTime } from '@/lib/format';
import { myVoteStatus } from '@/lib/polls';
import {
  MONTHLY_CHARGES_SCHEDULE,
  nextMonthlyRun,
  PAYMENT_REMINDERS_SCHEDULE,
  toCronExpression,
} from '@/lib/schedule';

type VercelConfig = { crons: { path: string; schedule: string }[] };

describe('cron schedule', () => {
  it('matches the crons Vercel runs', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;
    const scheduleOf = (path: string) => config.crons.find((cron) => cron.path === path)?.schedule;

    expect(scheduleOf('/api/cron/monthly-charges')).toBe(
      toCronExpression(MONTHLY_CHARGES_SCHEDULE),
    );
    expect(scheduleOf('/api/cron/payment-reminders')).toBe(
      toCronExpression(PAYMENT_REMINDERS_SCHEDULE),
    );
  });

  it('finds the next run this month or next month', () => {
    const beforeRun = new Date('2026-10-31T12:00:00Z');
    const afterRun = new Date('2026-11-10T08:00:00Z');

    expect(nextMonthlyRun(PAYMENT_REMINDERS_SCHEDULE, beforeRun).toISOString()).toBe(
      '2026-11-10T07:00:00.000Z',
    );
    expect(nextMonthlyRun(PAYMENT_REMINDERS_SCHEDULE, afterRun).toISOString()).toBe(
      '2026-12-10T07:00:00.000Z',
    );
  });

  it('shows the reminder time in Cairo time', () => {
    const next = nextMonthlyRun(PAYMENT_REMINDERS_SCHEDULE, new Date('2026-10-31T12:00:00Z'));

    expect(formatCairoDayMonthTime(next)).toBe('10 Nov, 9:00 AM');
  });
});

describe('myVoteStatus', () => {
  it('has no status for someone who represents no unit', () => {
    expect(myVoteStatus(true, [], new Set())).toBeNull();
  });

  it('asks for a vote while a represented unit has not voted', () => {
    expect(myVoteStatus(true, ['u1', 'u2'], new Set(['u1']))).toBe('needed');
  });

  it('says voted once every represented unit has voted, open or closed', () => {
    expect(myVoteStatus(true, ['u1'], new Set(['u1']))).toBe('voted');
    expect(myVoteStatus(false, ['u1'], new Set(['u1']))).toBe('voted');
  });

  it('stops asking once the poll is closed', () => {
    expect(myVoteStatus(false, ['u1'], new Set())).toBeNull();
  });
});
