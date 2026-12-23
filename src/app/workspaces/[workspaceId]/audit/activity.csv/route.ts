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
import { formatCairoSpreadsheetDateTime } from '@/lib/format';
import { can } from '@/lib/permissions';
import { getDictionary } from '@/server/i18n';

type RouteContext = { params: Promise<{ workspaceId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const { workspaceId } = await params;
  const membership = await getRouteMember(request, workspaceId);
  if (membership instanceof Response) {
    return membership;
  }
  if (!membership || !can(membership.role, 'audit:view')) {
    return notFoundResponse();
  }

  const query = parseActivityQuery(Object.fromEntries(new URL(request.url).searchParams));
  const entries = await listAuditForExport(workspaceId, {
    actor: query.actor,
    actionPrefixes: categoryPrefixes(query.category),
  });
  const [lookups, dictionary] = await Promise.all([
    loadAuditTargets(workspaceId, collectTargets(entries)),
    getDictionary(),
  ]);

  const rows = entries.map((entry) => {
    const description = describeActivity(entry, lookups, dictionary);
    return [
      formatCairoSpreadsheetDateTime(entry.createdAt),
      entry.actor?.name ?? dictionary.activity.system,
      plainText(description.segments),
      description.meta,
    ];
  });

  return csvResponse(
    `activity-${toIsoDate(cairoToday())}.csv`,
    toCsv(dictionary.activity.csv.header, rows),
  );
}
