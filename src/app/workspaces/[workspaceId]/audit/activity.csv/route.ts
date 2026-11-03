import { getRouteMember } from '@/server/auth/route-member';
import { listAuditForExport, loadAuditTargets } from '@/server/services/audit';
import { csvResponse, notFoundResponse } from '@/server/http';
import {
  categoryPrefixes,
  collectTargets,
  describeActivity,
  parseActivityQuery,
  plainText,
} from '@/lib/activity';
import { toCsv } from '@/lib/csv';
import { cairoToday } from '@/lib/dates';
import { toIsoDate } from '@/lib/calendar';
import { formatCairoDateTime } from '@/lib/format';
import { can } from '@/lib/permissions';

type RouteContext = { params: Promise<{ workspaceId: string }> };

const HEADER = ['Time (Cairo)', 'Person', 'What happened', 'Details'];
const SYSTEM_NAME = 'Sakan (automatic)';

export async function GET(request: Request, { params }: RouteContext) {
  const { workspaceId } = await params;
  const membership = await getRouteMember(workspaceId);
  if (!membership || !can(membership.role, 'audit:view')) {
    return notFoundResponse();
  }

  const query = parseActivityQuery(Object.fromEntries(new URL(request.url).searchParams));
  const entries = await listAuditForExport(workspaceId, {
    actor: query.actor,
    actionPrefixes: categoryPrefixes(query.category),
  });
  const lookups = await loadAuditTargets(workspaceId, collectTargets(entries));

  const rows = entries.map((entry) => {
    const description = describeActivity(entry, lookups);
    return [
      formatCairoDateTime(entry.createdAt),
      entry.actor?.name ?? SYSTEM_NAME,
      plainText(description.segments),
      description.meta,
    ];
  });

  return csvResponse(`activity-${toIsoDate(cairoToday())}.csv`, toCsv(HEADER, rows));
}
