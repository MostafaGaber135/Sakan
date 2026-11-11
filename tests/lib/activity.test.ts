import { describe, expect, it } from 'vitest';
import {
  categoryPrefixes,
  collectTargets,
  describeActivity,
  groupByDay,
  parseActivityQuery,
  plainText,
  type ActivityLookups,
} from '@/lib/activity';
import { ar } from '@/lib/i18n/dictionaries/ar';

const lookups: ActivityLookups = {
  workspaceId: 'ws',
  units: new Map([['unit-301', 'A-301']]),
  requests: new Map([['req-41', 'Water leaking from bathroom ceiling']]),
  polls: new Map([['poll-1', 'Allow pets in the garden?']]),
  people: new Map([
    ['user-ahmed', 'Ahmed Samir'],
    ['user-nour', 'Nour El-Sayed'],
  ]),
  memberNames: new Map([['member-ahmed', 'Ahmed Samir']]),
};

function sentence(action: string, details: unknown, targetId: string | null = null) {
  const description = describeActivity({ action, details, targetId }, lookups);
  return {
    text: plainText(description.segments),
    meta: description.meta,
    segments: description.segments,
  };
}

describe('describeActivity', () => {
  it('writes payments and charges as sentences with money', () => {
    expect(
      sentence('payment.recorded', { unitId: 'unit-301', amountPiasters: 206_250 }),
    ).toMatchObject({
      text: 'recorded a payment for A-301',
      meta: 'EGP 2,062.50',
    });
    expect(
      sentence('fees.charges_generated', { period: '2026-11', created: 12, skipped: 0 }),
    ).toMatchObject({
      text: 'generated monthly charges for 2026-11',
      meta: '12 units charged · 0 already charged',
    });
  });

  it('links the unit, request and poll it mentions', () => {
    const payment = sentence('payment.recorded', { unitId: 'unit-301', amountPiasters: 1 });
    expect(payment.segments.at(-1)).toEqual({
      kind: 'link',
      text: 'A-301',
      href: '/workspaces/ws/units/unit-301/statement',
    });
    expect(sentence('maintenance.status_changed', { status: 'IN_PROGRESS' }, 'req-41').text).toBe(
      'moved request Water leaking from bathroom ceiling to In progress',
    );
    expect(sentence('poll.closed', {}, 'poll-1').text).toBe(
      'closed poll “Allow pets in the garden?” early',
    );
  });

  it('describes buildings, units, new requests and announcements', () => {
    expect(sentence('building.created', { name: 'Block C' }).text).toBe('added building Block C');
    expect(sentence('unit.created', { unitId: 'unit-301' }).text).toBe('added unit A-301');
    expect(sentence('unit.updated', { unitId: 'unit-301' }).text).toBe('edited unit A-301');
    expect(sentence('maintenance.created', { priority: 'URGENT' }, 'req-41')).toMatchObject({
      text: 'reported Water leaking from bathroom ceiling',
      meta: 'urgent',
    });
    expect(sentence('announcement.posted', { title: 'Water cut' }).text).toBe('posted “Water cut”');
    expect(sentence('announcement.updated', { title: 'Water cut' }).text).toBe(
      'edited “Water cut”',
    );
    expect(categoryPrefixes('UNITS')).toEqual(['building.', 'unit.']);
  });

  it('names people and roles', () => {
    expect(sentence('maintenance.assigned', { assigneeId: 'user-ahmed' }, 'req-41').text).toBe(
      'assigned request Water leaking from bathroom ceiling to Ahmed Samir',
    );
    expect(sentence('member.role_changed', { role: 'STAFF' }, 'member-ahmed')).toMatchObject({
      text: 'changed Ahmed Samir’s role',
      meta: 'Now Staff',
    });
    expect(
      sentence('resident.added', {
        unitId: 'unit-301',
        userId: 'user-nour',
        type: 'TENANT',
        isRepresentative: false,
      }),
    ).toMatchObject({ text: 'added Nour El-Sayed to A-301', meta: 'Tenant' });
  });

  it('stays readable when what it points to is gone', () => {
    expect(sentence('payment.recorded', { unitId: 'gone', amountPiasters: 0 }).text).toBe(
      'recorded a payment for a unit that was removed',
    );
    expect(sentence('member.removed', { userId: 'gone' }).text).toBe('removed a former member');
    expect(
      sentence('expense.recorded', { amountPiasters: 320_000, category: 'ELEVATOR' }),
    ).toMatchObject({
      text: 'recorded an expense',
      meta: 'Elevator · EGP 3,200.00 · no split',
    });
  });
});

describe('describeActivity in Arabic', () => {
  const arabic = (action: string, details: unknown, targetId: string | null = null) =>
    plainText(describeActivity({ action, details, targetId }, lookups, ar).segments);

  it('keeps the links and writes the sentence around them', () => {
    expect(arabic('payment.recorded', { unitId: 'unit-301', amountPiasters: 1 })).toBe(
      'سجّل دفعة للوحدة A-301',
    );
    expect(arabic('maintenance.status_changed', { status: 'RESOLVED' }, 'req-41')).toBe(
      'نقل الطلب Water leaking from bathroom ceiling إلى تم الحل',
    );
    expect(arabic('poll.closed', {}, 'poll-1')).toBe(
      'أنهى التصويت «Allow pets in the garden?» مبكرًا',
    );
  });

  it('labels days in Arabic', () => {
    const now = new Date('2026-10-31T18:00:00Z');
    const [group] = groupByDay([{ createdAt: now }], now, 'ar', ar);
    expect(group.label).toBe('اليوم · السبت، 31 أكتوبر 2026');
  });
});

describe('groupByDay', () => {
  it('groups by the Cairo day and marks today', () => {
    const now = new Date('2026-10-31T18:00:00Z');
    const groups = groupByDay(
      [
        { id: 1, createdAt: new Date('2026-10-31T17:00:00Z') },
        { id: 2, createdAt: new Date('2026-10-31T06:00:00Z') },
        { id: 3, createdAt: new Date('2026-10-30T22:30:00Z') },
        { id: 4, createdAt: new Date('2026-10-30T07:00:00Z') },
      ],
      now,
    );

    expect(groups.map((group) => group.label)).toEqual([
      'Today · Saturday, 31 Oct 2026',
      'Friday, 30 Oct 2026',
    ]);
    expect(groups[0].entries.map((entry) => entry.id)).toEqual([1, 2, 3]);
  });
});

describe('activity filters', () => {
  it('parses the filters with safe fallbacks', () => {
    expect(parseActivityQuery({ category: 'POLLS', actor: 'system' })).toEqual({
      category: 'POLLS',
      actor: 'system',
      before: null,
    });
    expect(parseActivityQuery({ category: 'nope' }).category).toBe('ALL');
    expect(categoryPrefixes('MEMBERS')).toEqual(['member.', 'invitation.']);
  });

  it('collects the ids an entry page needs to look up', () => {
    expect(
      collectTargets([
        { action: 'payment.recorded', targetId: 'unit-301', details: { unitId: 'unit-301' } },
        {
          action: 'maintenance.assigned',
          targetId: 'req-41',
          details: { assigneeId: 'user-ahmed' },
        },
        { action: 'member.role_changed', targetId: 'member-ahmed', details: { role: 'STAFF' } },
        { action: 'poll.closed', targetId: 'poll-1', details: null },
      ]),
    ).toEqual({
      unitIds: ['unit-301'],
      requestIds: ['req-41'],
      pollIds: ['poll-1'],
      userIds: ['user-ahmed'],
      memberIds: ['member-ahmed'],
    });
  });
});
