// Writes and pages through the workspace activity log.
// `recordAudit` is best-effort by design: a failure is logged and never blocks the action.
import 'server-only';
import { prisma } from '@/server/db';
import type { AuditAction, AuditDetails } from '@/lib/audit';

export const AUDIT_PAGE_SIZE = 50;

export type AuditEntry = {
  workspaceId: string;
  actorId: string | null;
  action: AuditAction;
  targetId?: string | null;
  details?: AuditDetails;
};

export async function recordAudit(entry: AuditEntry) {
  try {
    await prisma.auditLog.create({
      data: {
        workspaceId: entry.workspaceId,
        actorId: entry.actorId,
        action: entry.action,
        targetId: entry.targetId ?? null,
        details: entry.details ?? undefined,
      },
    });
  } catch (error) {
    console.error(`Could not record audit entry ${entry.action}`, error);
  }
}

export async function listAuditLog(workspaceId: string, options: { before?: string } = {}) {
  const cursor = options.before
    ? await prisma.auditLog.findFirst({
        where: { id: options.before, workspaceId },
        select: { id: true },
      })
    : null;

  const entries = await prisma.auditLog.findMany({
    where: { workspaceId },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: AUDIT_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor.id }, skip: 1 } : {}),
  });

  const hasMore = entries.length > AUDIT_PAGE_SIZE;
  const page = hasMore ? entries.slice(0, AUDIT_PAGE_SIZE) : entries;
  return { entries: page, nextBefore: hasMore ? page[page.length - 1].id : null };
}
