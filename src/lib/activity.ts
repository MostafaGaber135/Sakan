import type {
  ExpenseCategory,
  MaintenancePriority,
  MemberRole,
  ResidentType,
  SplitMethod,
} from '@/generated/prisma/client';
import type { MaintenanceStatus } from '@/lib/maintenance';
import { formatCairoLongDate } from '@/lib/format';
import { formatEGP } from '@/lib/money';
import { maintenanceRequestPath, pollPath, unitStatementPath } from '@/lib/paths';
import { toIsoDate } from '@/lib/calendar';
import { cairoToday } from '@/lib/dates';
import { getAuditLabel } from '@/lib/audit';
import { firstParam, oneOf, type SearchParams } from '@/lib/search-params';
import { en, type Dictionary } from '@/lib/i18n/dictionaries/en';
import type { Locale } from '@/lib/i18n/locales';

export const SYSTEM_ACTOR = 'system';
export const ANY_ACTOR = 'all';

export const ACTIVITY_CATEGORIES = {
  ALL: { prefixes: [] },
  PAYMENTS: { prefixes: ['payment.'] },
  CHARGES: { prefixes: ['fees.'] },
  EXPENSES: { prefixes: ['expense.'] },
  MEMBERS: { prefixes: ['member.', 'invitation.'] },
  RESIDENTS: { prefixes: ['resident.'] },
  UNITS: { prefixes: ['building.', 'unit.'] },
  MAINTENANCE: { prefixes: ['maintenance.'] },
  POLLS: { prefixes: ['poll.'] },
  ANNOUNCEMENTS: { prefixes: ['announcement.'] },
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

type Context = { lookups: ActivityLookups; dictionary: Dictionary };

function sentence(context: Context, key: string, ...things: Segment[]): Segment[] {
  const parts = context.dictionary.activity.sentences[key] ?? [];
  return parts.flatMap((part, index) => {
    const pieces = part ? [text(part)] : [];
    return index < things.length ? [...pieces, things[index]] : pieces;
  });
}

function unitSegment({ lookups, dictionary }: Context, unitId: string) {
  const number = lookups.units.get(unitId);
  return number
    ? link(number, unitStatementPath(lookups.workspaceId, unitId))
    : text(dictionary.activity.missing.unit);
}

function requestSegment({ lookups, dictionary }: Context, requestId: string | null) {
  const title = requestId ? lookups.requests.get(requestId) : undefined;
  return title && requestId
    ? link(title, maintenanceRequestPath(lookups.workspaceId, requestId))
    : text(dictionary.activity.missing.request);
}

function pollSegment({ lookups, dictionary }: Context, pollId: string | null) {
  const question = pollId ? lookups.polls.get(pollId) : undefined;
  return question && pollId
    ? link(dictionary.activity.quote(question), pollPath(lookups.workspaceId, pollId))
    : text(dictionary.activity.missing.poll);
}

function personName({ lookups, dictionary }: Context, userId: string) {
  return lookups.people.get(userId) ?? dictionary.activity.missing.person;
}

function roleLabel(dictionary: Dictionary, role: string) {
  return dictionary.roles[role as MemberRole] ?? '';
}

type Description = { segments: Segment[]; meta: string };
type Describer = (entry: ActivityEntry, context: Context) => Description;

const only =
  (key: string): Describer =>
  (_entry, context) => ({
    segments: sentence(context, key),
    meta: '',
  });

const DESCRIBERS: Record<string, Describer> = {
  'fees.charges_generated': (entry, context) => {
    const details = detailsOf(entry);
    const meta = context.dictionary.activity.meta;
    return {
      segments: sentence(context, 'chargesGenerated', strong(stringOf(details.period))),
      meta: joinMeta(
        meta.unitsCharged(numberOf(details.created)),
        meta.alreadyCharged(numberOf(details.skipped)),
      ),
    };
  },
  'fees.plan_set': (entry, context) => {
    const details = detailsOf(entry);
    const meta = context.dictionary.activity.meta;
    return {
      segments: sentence(context, 'planSet'),
      meta: joinMeta(
        stringOf(details.method) === 'BY_AREA' ? meta.perSqm : meta.fixedPerUnit,
        formatEGP(numberOf(details.amountPiasters)),
      ),
    };
  },
  'payment.recorded': (entry, context) => {
    const details = detailsOf(entry);
    return {
      segments: sentence(
        context,
        'paymentRecorded',
        unitSegment(context, stringOf(details.unitId)),
      ),
      meta: formatEGP(numberOf(details.amountPiasters)),
    };
  },
  'payment.voided': (entry, context) => {
    const details = detailsOf(entry);
    return {
      segments: sentence(context, 'paymentVoided', unitSegment(context, stringOf(details.unitId))),
      meta: joinMeta(formatEGP(numberOf(details.amountPiasters)), stringOf(details.reason)),
    };
  },
  'charge.voided': (entry, context) => {
    const details = detailsOf(entry);
    return {
      segments: sentence(context, 'chargeVoided', unitSegment(context, stringOf(details.unitId))),
      meta: joinMeta(
        stringOf(details.period),
        formatEGP(numberOf(details.amountPiasters)),
        stringOf(details.reason),
      ),
    };
  },
  'charge.recharged': (entry, context) => {
    const details = detailsOf(entry);
    return {
      segments: sentence(
        context,
        'chargeRecharged',
        strong(stringOf(details.period)),
        unitSegment(context, stringOf(details.unitId)),
      ),
      meta: formatEGP(numberOf(details.amountPiasters)),
    };
  },
  'payment.receipt_attached': only('receiptAttached'),
  'expense.voided': (entry, context) => {
    const details = detailsOf(entry);
    return {
      segments: sentence(context, 'expenseVoided'),
      meta: joinMeta(
        stringOf(details.description),
        formatEGP(numberOf(details.amountPiasters)),
        stringOf(details.reason),
      ),
    };
  },
  'expense.recorded': (entry, context) => {
    const details = detailsOf(entry);
    const { labels, activity } = context.dictionary;
    const category = stringOf(details.category) as ExpenseCategory;
    const split = (stringOf(details.splitMethod) || 'NONE') as SplitMethod | 'NONE';
    return {
      segments: sentence(context, 'expenseRecorded'),
      meta: joinMeta(
        stringOf(details.description) || labels.expenseCategories[category],
        formatEGP(numberOf(details.amountPiasters)),
        split === 'NONE' ? activity.meta.noSplit : activity.meta.split(labels.splitMethods[split]),
      ),
    };
  },
  'member.invited': (entry, context) => {
    const details = detailsOf(entry);
    return {
      segments: sentence(context, 'memberInvited', strong(stringOf(details.email))),
      meta: roleLabel(context.dictionary, stringOf(details.role)),
    };
  },
  'invitation.renewed': (entry, context) => ({
    segments: sentence(context, 'invitationRenewed', strong(stringOf(detailsOf(entry).email))),
    meta: '',
  }),
  'invitation.deleted': only('invitationDeleted'),
  'invitation.declined': only('invitationDeclined'),
  'member.role_changed': (entry, context) => {
    const role = roleLabel(context.dictionary, stringOf(detailsOf(entry).role));
    const name =
      (entry.targetId && context.lookups.memberNames.get(entry.targetId)) ||
      context.dictionary.activity.missing.person;
    return {
      segments: sentence(context, 'roleChanged', strong(name)),
      meta: role ? context.dictionary.activity.meta.now(role) : '',
    };
  },
  'member.removed': (entry, context) => ({
    segments: sentence(
      context,
      'memberRemoved',
      strong(personName(context, stringOf(detailsOf(entry).userId))),
    ),
    meta: '',
  }),
  'resident.added': (entry, context) => {
    const details = detailsOf(entry);
    const type = stringOf(details.type) as ResidentType;
    return {
      segments: sentence(
        context,
        'residentAdded',
        strong(personName(context, stringOf(details.userId))),
        unitSegment(context, stringOf(details.unitId)),
      ),
      meta: joinMeta(
        context.dictionary.labels.residentTypes[type],
        details.isRepresentative === true && context.dictionary.activity.meta.representative,
      ),
    };
  },
  'resident.ended': only('residentEnded'),
  'resident.move_in_changed': (entry, context) => {
    const details = detailsOf(entry);
    return {
      segments: sentence(context, 'moveInChanged', unitSegment(context, stringOf(details.unitId))),
      meta: context.dictionary.activity.meta.movedIn(stringOf(details.from), stringOf(details.to)),
    };
  },
  'resident.representative_set': only('representativeSet'),
  'building.created': (entry, context) => ({
    segments: sentence(context, 'buildingCreated', strong(stringOf(detailsOf(entry).name))),
    meta: '',
  }),
  'unit.created': (entry, context) => ({
    segments: sentence(
      context,
      'unitCreated',
      unitSegment(context, stringOf(detailsOf(entry).unitId)),
    ),
    meta: '',
  }),
  'unit.updated': (entry, context) => ({
    segments: sentence(
      context,
      'unitUpdated',
      unitSegment(context, stringOf(detailsOf(entry).unitId)),
    ),
    meta: '',
  }),
  'maintenance.created': (entry, context) => {
    const priority = stringOf(detailsOf(entry).priority) as MaintenancePriority;
    return {
      segments: sentence(context, 'maintenanceCreated', requestSegment(context, entry.targetId)),
      meta: (context.dictionary.labels.priorities[priority] ?? priority).toLowerCase(),
    };
  },
  'maintenance.assigned': (entry, context) => ({
    segments: sentence(
      context,
      'maintenanceAssigned',
      requestSegment(context, entry.targetId),
      strong(personName(context, stringOf(detailsOf(entry).assigneeId))),
    ),
    meta: '',
  }),
  'maintenance.status_changed': (entry, context) => {
    const status = stringOf(detailsOf(entry).status) as MaintenanceStatus;
    const label = context.dictionary.labels.requestStages[status] ?? status;
    return {
      segments: sentence(
        context,
        'statusChanged',
        requestSegment(context, entry.targetId),
        text(label),
      ),
      meta: '',
    };
  },
  'announcement.posted': (entry, context) => ({
    segments: sentence(
      context,
      'announcementPosted',
      strong(context.dictionary.activity.quote(stringOf(detailsOf(entry).title))),
    ),
    meta: '',
  }),
  'announcement.updated': (entry, context) => ({
    segments: sentence(
      context,
      'announcementUpdated',
      strong(context.dictionary.activity.quote(stringOf(detailsOf(entry).title))),
    ),
    meta: '',
  }),
  'announcement.deleted': only('announcementDeleted'),
  'poll.created': (entry, context) => ({
    segments: sentence(context, 'pollCreated', pollSegment(context, entry.targetId)),
    meta: '',
  }),
  'poll.closed': (entry, context) => ({
    segments: sentence(context, 'pollClosed', pollSegment(context, entry.targetId)),
    meta: '',
  }),
};

export function describeActivity(
  entry: ActivityEntry,
  lookups: ActivityLookups,
  dictionary: Dictionary = en,
): Description {
  const describe = DESCRIBERS[entry.action];
  if (describe) {
    return describe(entry, { lookups, dictionary });
  }
  return { segments: [text(getAuditLabel(entry.action).toLowerCase())], meta: '' };
}

export function plainText(segments: Segment[]) {
  return segments.map((segment) => segment.text).join('');
}

export function groupByDay<Entry extends { createdAt: Date }>(
  entries: Entry[],
  now: Date,
  locale: Locale = 'en',
  dictionary: Dictionary = en,
) {
  const today = toIsoDate(cairoToday(now));
  const groups: { key: string; label: string; entries: Entry[] }[] = [];
  for (const entry of entries) {
    const key = toIsoDate(cairoToday(entry.createdAt));
    const last = groups.at(-1);
    if (last?.key === key) {
      last.entries.push(entry);
      continue;
    }
    const long = formatCairoLongDate(entry.createdAt, locale);
    groups.push({
      key,
      label: key === today ? dictionary.activity.today(long) : long,
      entries: [entry],
    });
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
