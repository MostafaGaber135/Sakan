import { describe, expect, it } from 'vitest';
import { activeNavKey, mobileTabs, moreGroups, sidebarGroups } from '@/lib/navigation';

const base = { workspaceId: 'ws1' };

function keysOf(groups: ReturnType<typeof sidebarGroups>) {
  return groups.map((group) => ({ label: group.label, keys: group.items.map((item) => item.key) }));
}

describe('sidebarGroups', () => {
  it('gives the admin everything, plus the activity log', () => {
    expect(keysOf(sidebarGroups({ ...base, role: 'ADMIN' }))).toEqual([
      { label: undefined, keys: ['dashboard'] },
      { label: 'Building', keys: ['members', 'units'] },
      { label: 'Money', keys: ['finance', 'expenses'] },
      { label: 'Community', keys: ['maintenance', 'announcements', 'polls', 'chat'] },
      { label: 'Admin', keys: ['activity'] },
    ]);
  });

  it('hides members and the activity log from the treasurer', () => {
    const keys = keysOf(sidebarGroups({ ...base, role: 'TREASURER' })).flatMap(
      (group) => group.keys,
    );

    expect(keys).not.toContain('members');
    expect(keys).not.toContain('activity');
    expect(keys).toContain('finance');
  });

  it('shows staff only assigned work, announcements and chat', () => {
    expect(keysOf(sidebarGroups({ ...base, role: 'STAFF' }))).toEqual([
      { label: undefined, keys: ['dashboard'] },
      { label: 'Work', keys: ['assigned'] },
      { label: 'Community', keys: ['announcements', 'chat'] },
    ]);
  });

  it('gives a resident Home and their own unit', () => {
    const groups = sidebarGroups({
      ...base,
      role: 'RESIDENT',
      myUnit: { id: 'u1', number: 'A-301' },
    });

    expect(groups[0].items.map((item) => [item.label, item.href])).toEqual([
      ['Home', '/workspaces/ws1'],
      ['My unit · A-301', '/workspaces/ws1/units/u1/statement'],
    ]);
  });

  it('leaves out "My unit" for a resident without a unit', () => {
    const keys = sidebarGroups({ ...base, role: 'RESIDENT' })[0].items.map((item) => item.key);

    expect(keys).toEqual(['dashboard']);
  });

  it('attaches the counts', () => {
    const groups = sidebarGroups({ ...base, role: 'ADMIN', counts: { members: 16, polls: 2 } });
    const items = groups.flatMap((group) => group.items);

    expect(items.find((item) => item.key === 'members')?.count).toBe(16);
    expect(items.find((item) => item.key === 'units')?.count).toBeUndefined();
  });
});

describe('mobile navigation', () => {
  it('fills four slots per role before "More"', () => {
    expect(mobileTabs({ ...base, role: 'ADMIN' }).map((item) => item.shortLabel)).toEqual([
      'Home',
      'Units',
      'Money',
      'Requests',
    ]);
    expect(
      mobileTabs({ ...base, role: 'RESIDENT', myUnit: { id: 'u1', number: 'A-301' } }).map(
        (item) => item.shortLabel,
      ),
    ).toEqual(['Home', 'My unit', 'Requests', 'Community']);
  });

  it('puts the rest of the sidebar behind "More"', () => {
    const keys = moreGroups({ ...base, role: 'ADMIN' }).flatMap((group) =>
      group.items.map((item) => item.key),
    );

    expect(keys).toEqual(['members', 'expenses', 'announcements', 'polls', 'chat', 'activity']);
  });
});

describe('activeNavKey', () => {
  const items = sidebarGroups({ ...base, role: 'ADMIN' }).flatMap((group) => group.items);

  it('matches the dashboard only exactly', () => {
    expect(activeNavKey('/workspaces/ws1', items)).toBe('dashboard');
    expect(activeNavKey('/workspaces/ws1/polls/p1', items)).toBe('polls');
  });

  it('keeps a section active on its detail pages', () => {
    expect(activeNavKey('/workspaces/ws1/units/u1/statement', items)).toBe('units');
    expect(activeNavKey('/profile', items)).toBeNull();
  });
});
