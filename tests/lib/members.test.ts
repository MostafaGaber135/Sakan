import { describe, expect, it } from 'vitest';
import {
  countByRole,
  MEMBERS_PAGE_SIZE,
  parseMemberListQuery,
  shapeMemberList,
  type ListedMember,
} from '@/lib/members';
import { nextSort, withParams } from '@/lib/search-params';

function member(name: string, role: ListedMember['role'], joined: string): ListedMember {
  return {
    name,
    email: `${name.toLowerCase().replace(' ', '.')}@test.com`,
    role,
    joinedAt: new Date(joined),
  };
}

const MEMBERS = [
  member('Mostafa Gaber', 'ADMIN', '2026-03-03'),
  member('Mariam Adel', 'TREASURER', '2026-03-04'),
  member('Ahmed Samir', 'STAFF', '2026-04-12'),
  member('Karim Mansour', 'RESIDENT', '2026-03-05'),
];

describe('parseMemberListQuery', () => {
  it('falls back to sensible defaults for missing or unknown values', () => {
    expect(parseMemberListQuery({ role: 'OWNER', sort: 'email', dir: 'up' })).toEqual({
      search: '',
      role: 'ALL',
      sort: 'name',
      direction: 'asc',
      page: 1,
    });
  });

  it('reads valid values', () => {
    expect(
      parseMemberListQuery({
        q: ' karim ',
        role: 'STAFF',
        sort: 'joined',
        dir: 'desc',
        page: '2',
      }),
    ).toEqual({ search: 'karim', role: 'STAFF', sort: 'joined', direction: 'desc', page: 2 });
  });
});

describe('shapeMemberList', () => {
  const query = parseMemberListQuery({});

  it('sorts by name by default', () => {
    expect(shapeMemberList(MEMBERS, query).visible.map((m) => m.name)).toEqual([
      'Ahmed Samir',
      'Karim Mansour',
      'Mariam Adel',
      'Mostafa Gaber',
    ]);
  });

  it('filters by role and by name or email', () => {
    expect(
      shapeMemberList(MEMBERS, { ...query, role: 'STAFF' }).visible.map((m) => m.name),
    ).toEqual(['Ahmed Samir']);
    expect(shapeMemberList(MEMBERS, { ...query, search: 'mariam.adel' }).total).toBe(1);
  });

  it('sorts newest joiners first when asked', () => {
    const shaped = shapeMemberList(MEMBERS, { ...query, sort: 'joined', direction: 'desc' });

    expect(shaped.visible[0].name).toBe('Ahmed Samir');
  });

  it('splits the list into pages', () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      member(`Person ${index}`, 'RESIDENT', '2026-03-03'),
    );

    expect(shapeMemberList(many, query).visible).toHaveLength(MEMBERS_PAGE_SIZE);
    expect(shapeMemberList(many, query).total).toBe(12);
    expect(shapeMemberList(many, { ...query, page: 2 }).visible).toHaveLength(
      12 - MEMBERS_PAGE_SIZE,
    );
  });
});

describe('countByRole', () => {
  it('counts every role and the total', () => {
    expect(countByRole(MEMBERS)).toEqual({ ALL: 4, ADMIN: 1, TREASURER: 1, STAFF: 1, RESIDENT: 1 });
  });
});

describe('search param helpers', () => {
  it('sets and removes params while keeping the others', () => {
    expect(withParams('/members', { role: 'STAFF', q: 'ka' }, { q: null, sort: 'joined' })).toBe(
      '/members?role=STAFF&sort=joined',
    );
    expect(withParams('/members', {}, { q: '' })).toBe('/members');
  });

  it('flips the sorted column and starts others ascending', () => {
    expect(nextSort('name', { sort: 'name', direction: 'asc' })).toEqual({
      sort: 'name',
      direction: 'desc',
    });
    expect(nextSort('joined', { sort: 'name', direction: 'desc' })).toEqual({
      sort: 'joined',
      direction: 'asc',
    });
  });
});
