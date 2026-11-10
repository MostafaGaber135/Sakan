import type { MaintenanceStatus } from '@/lib/maintenance';
import { formatCairoLongDate } from '@/lib/format';
import {
  EXPENSE_CATEGORY_LABELS,
  REQUEST_STAGE_LABELS,
  RESIDENT_TYPE_LABELS,
  SPLIT_METHOD_LABELS,
} from '@/lib/labels';
import { formatEGP } from '@/lib/money';
import { ROLE_LABELS } from '@/lib/navigation';
import { maintenanceRequestPath, pollPath, unitStatementPath } from '@/lib/paths';
import { toIsoDate } from '@/lib/calendar';
import { cairoToday } from '@/lib/dates';
import { getAuditLabel } from '@/lib/audit';
import { firstParam, oneOf, type SearchParams } from '@/lib/search-params';

export const SYSTEM_ACTOR = 'system';
export const ANY_ACTOR = 'all';

export const ACTIVITY_CATEGORIES = {
  ALL: { label: 'All', prefixes: [] },
  PAYMENTS: { label: 'Payments', prefixes: ['payment.'] },
  CHARGES: { label: 'Charges', prefixes: ['fees.'] },
  EXPENSES: { label: 'Expenses', prefixes: ['expense.'] },
  MEMBERS: { label: 'Members & roles', prefixes: ['member.', 'invitation.'] },
  RESIDENTS: { label: 'Residents', prefixes: ['resident.'] },
  UNITS: { label: 'Buildings & units', prefixes: ['building.', 'unit.'] },
  MAINTENANCE: { label: 'Maintenance', prefixes: ['maintenance.'] },
  POLLS: { label: 'Polls', prefixes: ['poll.'] },
  ANNOUNCEMENTS: { label: 'Announcements', prefixes: ['announcement.'] },
} as const;

export type ActivityCategory = keyof typeof ACTIVITY_CATEGORIES;

const CATEGORY_KEYS = Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[];

export type ActivityQuery = { category: ActivityCategory; actor: string; before: string | null };

export function parseActivityQuery(params: SearchParams): ActivityQuery {
  return {
    category: oneOf(firstParam(params, 'category'), CATEGORY_KEYS, 'ALL'),
    actor: firstParam(params, 'actor') || ANY_ACTOR,
    before: firstParam(params, 'before') || null,
  };
}

export function categoryPrefixes(category: ActivityCategory): readonly string[] {
  return ACTIVITY_CATEGORIES[category].prefixes;
}

export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'link'; text: string; href: string };

export type ActivityEntry = {
  action: string;
  targetId: string | null;
  details: unknown;
};

export type ActivityLookups = {
  workspaceId: string;
  units: Map<string, string>;
  requests: Map<string, string>;
  polls: Map<string, string>;
  people: Map<string, string>;
  memberNames: Map<string, string>;
};

const text = (value: string): Segment => ({ kind: 'text', text: value });
const strong = (value: string): Segment => ({ kind: 'strong', text: value });
const link = (value: string, href: string): Segment => ({ kind: 'link', text: value, href });

function detailsOf(entry: ActivityEntry): Record<string, unknown> {
  const details = entry.details;
  return details && typeof details === 'object' && !Array.isArray(details)
    ? (details as Record<string, unknown>)
    : {};
}

function stringOf(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function numberOf(value: unknown) {
  return typeof value === 'number' ? value : 0;
}

function joinMeta(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' · ');
}

function unitSegment(lookups: ActivityLookups, unitId: string) {
  const number = lookups.units.get(unitId);
  return number
    ? link(number, unitStatementPath(lookups.workspaceId, unitId))
    : text('a unit that was removed');
}

function requestSegment(lookups: ActivityLookups, requestId: string | null) {
  const title = requestId ? lookups.requests.get(requestId) : undefined;
  return title && requestId
    ? link(title, maintenanceRequestPath(lookups.workspaceId, requestId))
    : text('a request');
}

function pollSegment(lookups: ActivityLookups, pollId: string | null) {
  const question = pollId ? lookups.polls.get(pollId) : undefined;
  return question && pollId
    ? link(`“${question}”`, pollPath(lookups.workspaceId, pollId))
    : text('a poll');
}

function personName(lookups: ActivityLookups, userId: string) {
  return lookups.people.get(userId) ?? 'a former member';
}

type Description = { segments: Segment[]; meta: string };
type Describer = (entry: ActivityEntry, lookups: ActivityLookups) => Description;

const DESCRIBERS: Record<string, Describer> = {
  'fees.charges_generated': (entry) => {
    const details = detailsOf(entry);
    return {
      segments: [text('generated monthly charges for '), strong(stringOf(details.period))],
      meta: joinMeta(
        `${numberOf(details.created)} units charged`,
        `${numberOf(details.skipped)} already charged`,
      ),
    };
  },
  'fees.plan_set': (entry) => {
    const details = detailsOf(entry);
    const method = stringOf(details.method);
    return {
      segments: [text('changed the fee plan')],
      meta: joinMeta(
        method === 'BY_AREA' ? 'Per m²' : 'Fixed per unit',
        formatEGP(numberOf(details.amountPiasters)),
      ),
    };
  },
  'payment.recorded': (entry, lookups) => {
    const details = detailsOf(entry);
    return {
      segments: [text('recorded a payment for '), unitSegment(lookups, stringOf(details.unitId))],
      meta: formatEGP(numberOf(details.amountPiasters)),
    };
  },
  'payment.receipt_attached': () => ({ segments: [text('attached a payment receipt')], meta: '' }),
  'expense.recorded': (entry) => {
    const details = detailsOf(entry);
    const category = stringOf(details.category) as keyof typeof EXPENSE_CATEGORY_LABELS;
    const split = (stringOf(details.splitMethod) || 'NONE') as keyof typeof SPLIT_METHOD_LABELS;
    return {
      segments: [text('recorded an expense')],
      meta: joinMeta(
        stringOf(details.description) || EXPENSE_CATEGORY_LABELS[category],
        formatEGP(numberOf(details.amountPiasters)),
        split === 'NONE' ? 'no split' : `split ${SPLIT_METHOD_LABELS[split].toLowerCase()}`,
      ),
    };
  },
  'member.invited': (entry) => {
    const details = detailsOf(entry);
    const role = stringOf(details.role) as keyof typeof ROLE_LABELS;
    return {
      segments: [text('invited '), strong(stringOf(details.email))],
      meta: ROLE_LABELS[role] ?? '',
    };
  },
  'invitation.renewed': (entry) => ({
    segments: [
      text('sent the invitation to '),
      strong(stringOf(detailsOf(entry).email)),
      text(' again'),
    ],
    meta: '',
  }),
  'invitation.deleted': () => ({ segments: [text('revoked an invitation')], meta: '' }),
  'invitation.declined': () => ({ segments: [text('declined the invitation')], meta: '' }),
  'member.role_changed': (entry, lookups) => {
    const role = stringOf(detailsOf(entry).role) as keyof typeof ROLE_LABELS;
    const name = (entry.targetId && lookups.memberNames.get(entry.targetId)) || 'a former member';
    return {
      segments: [text('changed '), strong(name), text('’s role')],
      meta: ROLE_LABELS[role] ? `Now ${ROLE_LABELS[role]}` : '',
    };
  },
  'member.removed': (entry, lookups) => ({
    segments: [text('removed '), strong(personName(lookups, stringOf(detailsOf(entry).userId)))],
    meta: '',
  }),
  'resident.added': (entry, lookups) => {
    const details = detailsOf(entry);
    const type = stringOf(details.type) as keyof typeof RESIDENT_TYPE_LABELS;
    return {
      segments: [
        text('added '),
        strong(personName(lookups, stringOf(details.userId))),
        text(' to '),
        unitSegment(lookups, stringOf(details.unitId)),
      ],
      meta: joinMeta(
        RESIDENT_TYPE_LABELS[type],
        details.isRepresentative === true && 'representative',
      ),
    };
  },
  'resident.ended': () => ({ segments: [text('ended a residency')], meta: '' }),
  'resident.representative_set': () => ({
    segments: [text('changed a unit representative')],
    meta: '',
  }),
  'building.created': (entry) => ({
    segments: [text('added building '), strong(stringOf(detailsOf(entry).name))],
    meta: '',
  }),
  'unit.created': (entry, lookups) => ({
    segments: [text('added unit '), unitSegment(lookups, stringOf(detailsOf(entry).unitId))],
    meta: '',
  }),
  'unit.updated': (entry, lookups) => ({
    segments: [text('edited unit '), unitSegment(lookups, stringOf(detailsOf(entry).unitId))],
    meta: '',
  }),
  'maintenance.created': (entry, lookups) => ({
    segments: [text('reported '), requestSegment(lookups, entry.targetId)],
    meta: stringOf(detailsOf(entry).priority).toLowerCase(),
  }),
  'maintenance.assigned': (entry, lookups) => ({
    segments: [
      text('assigned request '),
      requestSegment(lookups, entry.targetId),
      text(' to '),
      strong(personName(lookups, stringOf(detailsOf(entry).assigneeId))),
    ],
    meta: '',
  }),
  'maintenance.status_changed': (entry, lookups) => {
    const status = stringOf(detailsOf(entry).status) as MaintenanceStatus;
    return {
      segments: [
        text('moved request '),
        requestSegment(lookups, entry.targetId),
        text(` to ${REQUEST_STAGE_LABELS[status] ?? status}`),
      ],
      meta: '',
    };
  },
  'announcement.posted': (entry) => ({
    segments: [text('posted '), strong(`“${stringOf(detailsOf(entry).title)}”`)],
    meta: '',
  }),
  'announcement.updated': (entry) => ({
    segments: [text('edited '), strong(`“${stringOf(detailsOf(entry).title)}”`)],
    meta: '',
  }),
  'announcement.deleted': () => ({ segments: [text('deleted an announcement')], meta: '' }),
  'poll.created': (entry, lookups) => ({
    segments: [text('created poll '), pollSegment(lookups, entry.targetId)],
    meta: '',
  }),
  'poll.closed': (entry, lookups) => ({
    segments: [text('closed poll '), pollSegment(lookups, entry.targetId), text(' early')],
    meta: '',
  }),
};

export function describeActivity(entry: ActivityEntry, lookups: ActivityLookups): Description {
  const describe = DESCRIBERS[entry.action];
  if (describe) {
    return describe(entry, lookups);
  }
  return { segments: [text(getAuditLabel(entry.action).toLowerCase())], meta: '' };
}

export function plainText(segments: Segment[]) {
  return segments.map((segment) => segment.text).join('');
}

export function groupByDay<Entry extends { createdAt: Date }>(entries: Entry[], now: Date) {
  const today = toIsoDate(cairoToday(now));
  const groups: { key: string; label: string; entries: Entry[] }[] = [];
  for (const entry of entries) {
    const key = toIsoDate(cairoToday(entry.createdAt));
    const last = groups.at(-1);
    if (last?.key === key) {
      last.entries.push(entry);
      continue;
    }
    const long = formatCairoLongDate(entry.createdAt);
    groups.push({ key, label: key === today ? `Today · ${long}` : long, entries: [entry] });
  }
  return groups;
}

export function collectTargets(entries: ActivityEntry[]) {
  const unitIds = new Set<string>();
  const requestIds = new Set<string>();
  const pollIds = new Set<string>();
  const userIds = new Set<string>();
  const memberIds = new Set<string>();

  for (const entry of entries) {
    const details = detailsOf(entry);
    const add = (set: Set<string>, value: unknown) => {
      if (typeof value === 'string' && value) {
        set.add(value);
      }
    };
    add(unitIds, details.unitId);
    add(userIds, details.userId);
    add(userIds, details.assigneeId);
    if (entry.action.startsWith('maintenance.')) {
      add(requestIds, entry.targetId);
    }
    if (entry.action.startsWith('poll.')) {
      add(pollIds, entry.targetId);
    }
    if (entry.action === 'member.role_changed') {
      add(memberIds, entry.targetId);
    }
  }
  return {
    unitIds: [...unitIds],
    requestIds: [...requestIds],
    pollIds: [...pollIds],
    userIds: [...userIds],
    memberIds: [...memberIds],
  };
}
