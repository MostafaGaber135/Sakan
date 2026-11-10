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
import { shortPlaceName } from '@/lib/text';
import { getDictionary, getLocale } from '@/server/i18n';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSelect } from '@/components/ui/link-select';
import { PageHeader } from '@/components/ui/page-header';
import { TableFooter, TableWrap } from '@/components/ui/table';
import { FilterChips } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { ActivityEntryRow, type ActivityRow } from '@/components/activity/activity-entry';

type Entry = Awaited<ReturnType<typeof listAuditLog>>['entries'][number];

type ActorNames = { system: string; deleted: string };

function actorOf(
  entry: Entry,
  names: ActorNames,
): Pick<ActivityRow, 'actorName' | 'actorKind' | 'actorAvatarUrl'> {
  if (!entry.actor) {
    return { actorName: names.system, actorKind: 'system', actorAvatarUrl: null };
  }
  const deleted = entry.actor.name === DELETED_USER_NAME;
  return {
    actorName: deleted ? names.deleted : entry.actor.name,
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
  const [{ entries, nextBefore }, actors, dictionary, locale] = await Promise.all([
    listAuditLog(workspaceId, { ...filters, before: query.before }),
    listAuditActors(workspaceId),
    getDictionary(),
    getLocale(),
  ]);
  const text = dictionary.activity;
  const names = { system: text.system, deleted: dictionary.common.deletedUser };
  const lookups = await loadAuditTargets(workspaceId, collectTargets(entries));
  const rows: ActivityRow[] = entries.map((entry) => ({
    id: entry.id,
    ...actorOf(entry, names),
    ...describeActivity(entry, lookups, dictionary),
    createdAt: entry.createdAt,
  }));

  const basePath = workspacePath(workspaceId, 'audit');
  const link = (changes: Record<string, string | null>) =>
    withParams(basePath, search, { before: null, ...changes });
  const exportHref = withParams(`${basePath}/activity.csv`, search, { before: null });
  const groups = groupByDay(rows, new Date(), locale, dictionary);
  const oldest = rows.at(-1);

  return (
    <PageReveal>
      <MobileHeader title={text.mobileTitle} backHref={workspacePath(workspaceId)} />
      <div className="hidden md:block">
        <PageHeader
          title={text.title}
          description={text.description(shortPlaceName(workspace.name))}
          actions={
            <ButtonLink href={exportHref} icon={Download} prefetch={false}>
              {text.exportCsv}
            </ButtonLink>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <LinkSelect
          label={text.person}
          value={query.actor}
          className="w-full sm:w-50"
          options={[
            { value: ANY_ACTOR, label: text.everyone, href: link({ actor: null }) },
            ...actors.map((actor) => ({
              value: actor.id,
              label: actor.name,
              href: link({ actor: actor.id }),
            })),
            { value: SYSTEM_ACTOR, label: text.system, href: link({ actor: SYSTEM_ACTOR }) },
          ]}
        />
        <FilterChips
          label={text.kind}
          items={(Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[]).map((category) => ({
            href: link({ category: category === 'ALL' ? null : category }),
            label: text.categories[category],
            active: query.category === category,
          }))}
        />
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={History} title={text.emptyTitle} body={text.emptyBody} />
        </Card>
      ) : (
        <TableWrap>
          {groups.map((group, index) => (
            <section key={group.key} aria-label={group.label}>
              <header className="flex items-center justify-between border-b border-border bg-surface-2 px-5 py-2.5 text-xs">
                <span className="font-semibold text-text-2">{group.label}</span>
                {index === 0 && <span className="text-text-3">{text.cairoTime}</span>}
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
              {text.showing(rows.length, oldest ? formatCairoDate(oldest.createdAt, locale) : null)}
            </span>
            {nextBefore && (
              <ButtonLink
                href={withParams(basePath, search, { before: nextBefore })}
                size="sm"
                icon={ChevronDown}
              >
                {text.olderEntries}
              </ButtonLink>
            )}
          </TableFooter>
        </TableWrap>
      )}
    </PageReveal>
  );
}
