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
import { getDictionary, getLocale } from '@/server/i18n';

type RouteContext = { params: Promise<{ workspaceId: string }> };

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
  const [lookups, dictionary, locale] = await Promise.all([
    loadAuditTargets(workspaceId, collectTargets(entries)),
    getDictionary(),
    getLocale(),
  ]);

  const rows = entries.map((entry) => {
    const description = describeActivity(entry, lookups, dictionary);
    return [
      formatCairoDateTime(entry.createdAt, locale),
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
