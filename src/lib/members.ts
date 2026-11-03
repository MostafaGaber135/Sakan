// Searching, filtering, sorting and paging the member list, driven by the page's URL.
// Pure functions: the members page loads everyone once and shapes the list with these.
import type { MemberRole } from '@/generated/prisma/client';
import { MEMBER_ROLES } from '@/lib/permissions';
import { firstParam, oneOf, type SearchParams, type SortDirection } from '@/lib/search-params';

export const MEMBERS_PAGE_SIZE = 8;

const MEMBER_SORTS = ['name', 'joined'] as const;
const ROLE_FILTERS = ['ALL', ...MEMBER_ROLES] as const;
const DIRECTIONS = ['asc', 'desc'] as const;

export type MemberSort = (typeof MEMBER_SORTS)[number];
export type RoleFilter = (typeof ROLE_FILTERS)[number];

export type MemberListQuery = {
  search: string;
  role: RoleFilter;
  sort: MemberSort;
  direction: SortDirection;
  showAll: boolean;
};

export type ListedMember = {
  name: string;
  email: string;
  role: MemberRole;
  joinedAt: Date;
};

export function parseMemberListQuery(params: SearchParams): MemberListQuery {
  return {
    search: (firstParam(params, 'q') ?? '').trim(),
    role: oneOf(firstParam(params, 'role'), ROLE_FILTERS, 'ALL'),
    sort: oneOf(firstParam(params, 'sort'), MEMBER_SORTS, 'name'),
    direction: oneOf(firstParam(params, 'dir'), DIRECTIONS, 'asc'),
    showAll: firstParam(params, 'show') === 'all',
  };
}

export function countByRole(members: ListedMember[]) {
  const counts: Record<RoleFilter, number> = {
    ALL: members.length,
    ADMIN: 0,
    TREASURER: 0,
    STAFF: 0,
    RESIDENT: 0,
  };
  for (const member of members) {
    counts[member.role] += 1;
  }
  return counts;
}

function matchesSearch(member: ListedMember, search: string) {
  const needle = search.toLowerCase();
  return member.name.toLowerCase().includes(needle) || member.email.toLowerCase().includes(needle);
}

function compareMembers(a: ListedMember, b: ListedMember, sort: MemberSort) {
  if (sort === 'joined') {
    return a.joinedAt.getTime() - b.joinedAt.getTime();
  }
  return a.name.localeCompare(b.name);
}

/** Filters and sorts, then keeps the first page unless "show all" is on. */
export function shapeMemberList<Member extends ListedMember>(
  members: Member[],
  query: MemberListQuery,
) {
  const filtered = members
    .filter((member) => query.role === 'ALL' || member.role === query.role)
    .filter((member) => !query.search || matchesSearch(member, query.search))
    .sort((a, b) => {
      const order = compareMembers(a, b, query.sort);
      return query.direction === 'asc' ? order : -order;
    });

  return {
    visible: query.showAll ? filtered : filtered.slice(0, MEMBERS_PAGE_SIZE),
    total: filtered.length,
  };
}
