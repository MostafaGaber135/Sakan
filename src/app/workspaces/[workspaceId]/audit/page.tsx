import { PageReveal } from '@/components/motion/page-reveal';
import { notFound } from 'next/navigation';
import { ChevronDown, Download, History } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { DELETED_USER_NAME, getAvatarUrl } from '@/server/services/profile';
import { listAuditActors, listAuditLog, loadAuditTargets } from '@/server/services/audit';
import {
  ACTIVITY_CATEGORIES,
  ANY_ACTOR,
  categoryPrefixes,
  collectTargets,
  describeActivity,
  groupByDay,
  parseActivityQuery,
  SYSTEM_ACTOR,
  type ActivityCategory,
} from '@/lib/activity';
import { formatCairoDate } from '@/lib/format';
import { can } from '@/lib/permissions';
import { workspacePath } from '@/lib/paths';
import { withParams } from '@/lib/search-params';
import { pluralize, shortPlaceName } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSelect } from '@/components/ui/link-select';
import { PageHeader } from '@/components/ui/page-header';
import { TableFooter, TableWrap } from '@/components/ui/table';
import { FilterChips } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { ActivityEntryRow, type ActivityRow } from '@/components/activity/activity-entry';

const SYSTEM_NAME = 'Sakan (automatic)';

type Entry = Awaited<ReturnType<typeof listAuditLog>>['entries'][number];

function actorOf(entry: Entry): Pick<ActivityRow, 'actorName' | 'actorKind' | 'actorAvatarUrl'> {
  if (!entry.actor) {
    return { actorName: SYSTEM_NAME, actorKind: 'system', actorAvatarUrl: null };
  }
  const deleted = entry.actor.name === DELETED_USER_NAME;
  return {
    actorName: entry.actor.name,
    actorKind: deleted ? 'deleted' : 'user',
    actorAvatarUrl: deleted ? null : getAvatarUrl(entry.actor),
  };
}

export default async function AuditPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/audit'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { workspace, membership } = await requireMember(workspaceId);
  if (!can(membership.role, 'audit:view')) {
    notFound();
  }

  const query = parseActivityQuery(search);
  const filters = { actor: query.actor, actionPrefixes: categoryPrefixes(query.category) };
  const [{ entries, nextBefore }, actors] = await Promise.all([
    listAuditLog(workspaceId, { ...filters, before: query.before }),
    listAuditActors(workspaceId),
  ]);
  const lookups = await loadAuditTargets(workspaceId, collectTargets(entries));
  const rows: ActivityRow[] = entries.map((entry) => ({
    id: entry.id,
    ...actorOf(entry),
    ...describeActivity(entry, lookups),
    createdAt: entry.createdAt,
  }));

  const basePath = workspacePath(workspaceId, 'audit');
  const link = (changes: Record<string, string | null>) =>
    withParams(basePath, search, { before: null, ...changes });
  const exportHref = withParams(`${basePath}/activity.csv`, search, { before: null });
  const groups = groupByDay(rows, new Date());
  const oldest = rows.at(-1);

  return (
    <PageReveal>
      <MobileHeader title="Activity" backHref={workspacePath(workspaceId)} />
      <div className="hidden md:block">
        <PageHeader
          title="Activity log"
          description={`Who did what in ${shortPlaceName(workspace.name)}. Only admins see this. Entries can't be edited or deleted.`}
          actions={
            <ButtonLink href={exportHref} icon={Download} prefetch={false}>
              Export CSV
            </ButtonLink>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <LinkSelect
          label="Person"
          value={query.actor}
          className="w-full sm:w-50"
          options={[
            { value: ANY_ACTOR, label: 'Everyone', href: link({ actor: null }) },
            ...actors.map((actor) => ({
              value: actor.id,
              label: actor.name,
              href: link({ actor: actor.id }),
            })),
            { value: SYSTEM_ACTOR, label: SYSTEM_NAME, href: link({ actor: SYSTEM_ACTOR }) },
          ]}
        />
        <FilterChips
          label="Kind of activity"
          items={(Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[]).map((category) => ({
            href: link({ category: category === 'ALL' ? null : category }),
            label: ACTIVITY_CATEGORIES[category].label,
            active: query.category === category,
          }))}
        />
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={History}
            title="Nothing recorded here"
            body="Try another person or kind of activity."
          />
        </Card>
      ) : (
        <TableWrap>
          {groups.map((group, index) => (
            <section key={group.key} aria-label={group.label}>
              <header className="flex items-center justify-between border-b border-border bg-surface-2 px-5 py-2.5 text-xs">
                <span className="font-semibold text-text-2">{group.label}</span>
                {index === 0 && <span className="text-text-3">Cairo time</span>}
              </header>
              <ul>
                {group.entries.map((row) => (
                  <ActivityEntryRow key={row.id} row={row} />
                ))}
              </ul>
            </section>
          ))}
          <TableFooter>
            <span>
              Showing {pluralize(rows.length, 'entry', 'entries')}
              {oldest && ` from ${formatCairoDate(oldest.createdAt)}`}
            </span>
            {nextBefore && (
              <ButtonLink
                href={withParams(basePath, search, { before: nextBefore })}
                size="sm"
                icon={ChevronDown}
              >
                Older entries
              </ButtonLink>
            )}
          </TableFooter>
        </TableWrap>
      )}
    </PageReveal>
  );
}
