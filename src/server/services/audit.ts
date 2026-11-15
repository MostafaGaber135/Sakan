import { unitLabels } from '@/lib/unit-label';
import 'server-only';
import { prisma } from '@/server/db';
import type { AuditAction, AuditDetails } from '@/lib/audit';
import type { Prisma } from '@/generated/prisma/client';

export const AUDIT_PAGE_SIZE = 50;

type AuditEntry = {
  workspaceId: string;
  actorId: string | null;
  action: AuditAction;
  targetId?: string | null;
  details?: AuditDetails;
};

function toAuditData(entry: AuditEntry) {
  return {
    workspaceId: entry.workspaceId,
    actorId: entry.actorId,
    action: entry.action,
    targetId: entry.targetId ?? null,
    details: entry.details ?? undefined,
  };
}

/** Best effort: a failed audit write is logged and never undoes the action. */
export async function recordAudit(entry: AuditEntry) {
  try {
    await prisma.auditLog.create({ data: toAuditData(entry) });
  } catch (error) {
    console.error(`Could not record audit entry ${entry.action}`, error);
  }
}

/** Runs the operation and its audit entry in one transaction: both are saved, or neither. */
export async function withAudit<Result>(
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
  entryFor: (result: Result) => AuditEntry | null,
) {
  return prisma.$transaction(async (transaction) => {
    const result = await operation(transaction);
    const entry = entryFor(result);
    if (entry) {
      await transaction.auditLog.create({ data: toAuditData(entry) });
    }
    return result;
  });
}

export const AUDIT_EXPORT_LIMIT = 5000;
const SYSTEM_ACTOR = 'system';
const ANY_ACTOR = 'all';

export type AuditFilters = { actor?: string; actionPrefixes?: readonly string[] };

function filterWhere(workspaceId: string, filters: AuditFilters) {
  const actor = filters.actor ?? ANY_ACTOR;
  const prefixes = filters.actionPrefixes ?? [];
  return {
    workspaceId,
    ...(actor === SYSTEM_ACTOR ? { actorId: null } : {}),
    ...(actor !== SYSTEM_ACTOR && actor !== ANY_ACTOR ? { actorId: actor } : {}),
    ...(prefixes.length > 0
      ? { OR: prefixes.map((prefix) => ({ action: { startsWith: prefix } })) }
      : {}),
  };
}

const ACTOR_SELECT = { id: true, name: true, avatarPathname: true, updatedAt: true } as const;
const ENTRY_ORDER = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

export async function listAuditLog(
  workspaceId: string,
  options: AuditFilters & { before?: string | null } = {},
) {
  const cursor = options.before
    ? await prisma.auditLog.findFirst({
        where: { id: options.before, workspaceId },
        select: { id: true },
      })
    : null;

  const entries = await prisma.auditLog.findMany({
    where: filterWhere(workspaceId, options),
    include: { actor: { select: ACTOR_SELECT } },
    orderBy: ENTRY_ORDER,
    take: AUDIT_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor.id }, skip: 1 } : {}),
  });

  const hasMore = entries.length > AUDIT_PAGE_SIZE;
  const page = hasMore ? entries.slice(0, AUDIT_PAGE_SIZE) : entries;
  return { entries: page, nextBefore: hasMore ? page[page.length - 1].id : null };
}

export async function listAuditForExport(workspaceId: string, filters: AuditFilters) {
  return prisma.auditLog.findMany({
    where: filterWhere(workspaceId, filters),
    include: { actor: { select: ACTOR_SELECT } },
    orderBy: ENTRY_ORDER,
    take: AUDIT_EXPORT_LIMIT,
  });
}

export async function listAuditActors(workspaceId: string) {
  const entries = await prisma.auditLog.findMany({
    where: { workspaceId, actorId: { not: null } },
    distinct: ['actorId'],
    select: { actor: { select: { id: true, name: true } } },
  });
  return entries
    .flatMap((entry) => (entry.actor ? [entry.actor] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
}

type AuditTargets = {
  unitIds: string[];
  requestIds: string[];
  pollIds: string[];
  userIds: string[];
  memberIds: string[];
};

export async function loadAuditTargets(workspaceId: string, targets: AuditTargets) {
  const [units, requests, polls, people, members] = await Promise.all([
    prisma.unit.findMany({
      where: { workspaceId, id: { in: targets.unitIds } },
      select: { id: true, number: true, building: { select: { name: true } } },
    }),
    prisma.maintenanceRequest.findMany({
      where: { workspaceId, id: { in: targets.requestIds } },
      select: { id: true, title: true },
    }),
    prisma.poll.findMany({
      where: { workspaceId, id: { in: targets.pollIds } },
      select: { id: true, question: true },
    }),
    prisma.user.findMany({
      where: { id: { in: targets.userIds } },
      select: { id: true, name: true },
    }),
    prisma.member.findMany({
      where: { workspaceId, id: { in: targets.memberIds } },
      select: { id: true, user: { select: { name: true } } },
    }),
  ]);
  return {
    workspaceId,
    units: unitLabels(units),
    requests: new Map(requests.map((request) => [request.id, request.title])),
    polls: new Map(polls.map((poll) => [poll.id, poll.question])),
    people: new Map(people.map((person) => [person.id, person.name])),
    memberNames: new Map(members.map((member) => [member.id, member.user.name])),
  };
}
