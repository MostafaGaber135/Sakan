import { PageReveal } from '@/components/motion/page-reveal';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { getAvatarUrl } from '@/server/services/profile';
import { MIN_SEARCH_LENGTH, searchWorkspace } from '@/server/search';
import { formatCairoDate } from '@/lib/format';
import { requestStage } from '@/lib/maintenance-list';
import { getDictionary, getLocale } from '@/server/i18n';
import { maintenanceRequestPath, pollPath, unitStatementPath, workspacePath } from '@/lib/paths';
import { firstParam } from '@/lib/search-params';
import { Avatar } from '@/components/ui/avatar';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SearchInput } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { MobileHeader } from '@/components/shell/mobile-header';
import { StagePill } from '@/components/maintenance/request-pills';
import { isolate } from '@/lib/bidi';

function ResultGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <ul>{children}</ul>
    </Card>
  );
}

function ResultRow({
  href,
  title,
  meta,
  start,
  end,
}: {
  href: string;
  title: string;
  meta?: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <li className="border-b border-border last:border-b-0">
      <Link
        href={href}
        className="flex min-h-14 items-center gap-3 px-5 py-3 text-text no-underline hover:bg-surface-2"
      >
        {start}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{title}</span>
          {meta && <span className="truncate text-xs text-text-3">{meta}</span>}
        </span>
        {end}
        <ChevronRight
          size={18}
          strokeWidth={2}
          aria-hidden
          className="icon-flip shrink-0 text-text-3"
        />
      </Link>
    </li>
  );
}

export default async function SearchPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/search'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { membership } = await requireMember(workspaceId);
  const query = (firstParam(search, 'q') ?? '').trim();
  const [results, dictionary, locale] = await Promise.all([
    searchWorkspace(workspaceId, { userId: membership.userId, role: membership.role }, query),
    getDictionary(),
    getLocale(),
  ]);
  const text = dictionary.search;
  const total = results
    ? results.units.length +
      results.people.length +
      results.requests.length +
      results.announcements.length +
      results.polls.length
    : 0;

  return (
    <PageReveal>
      <MobileHeader title={text.title} backHref={workspacePath(workspaceId)} />
      <div className="hidden md:block">
        <PageHeader title={query ? text.resultsFor(query) : text.title} />
      </div>
      <form role="search" action={workspacePath(workspaceId, 'search')} className="md:max-w-120">
        <SearchInput
          name="q"
          defaultValue={query}
          placeholder={dictionary.common.searchPlaceholder}
          aria-label={text.title}
          autoFocus={!query}
        />
      </form>

      {!results && <p className="text-sm text-text-3">{text.minLength(MIN_SEARCH_LENGTH)}</p>}
      {results && total === 0 && (
        <Card>
          <EmptyState icon={Search} title={text.nothingMatches(query)} body={text.emptyBody} />
        </Card>
      )}
      {results && results.units.length > 0 && (
        <ResultGroup title={text.units}>
          {results.units.map((unit) => (
            <ResultRow
              key={unit.id}
              href={unitStatementPath(workspaceId, unit.id)}
              title={unit.number}
              meta={text.unitMeta(isolate(unit.building.name), unit.floor)}
            />
          ))}
        </ResultGroup>
      )}
      {results && results.people.length > 0 && (
        <ResultGroup title={text.people}>
          {results.people.map((member) => (
            <ResultRow
              key={member.id}
              href={`${workspacePath(workspaceId, 'members')}?q=${encodeURIComponent(member.user.name)}`}
              title={member.user.name}
              meta={
                <>
                  {dictionary.roles[member.role]} ·{' '}
                  <span className="latin-digits">{member.user.email}</span>
                </>
              }
              start={<Avatar name={member.user.name} src={getAvatarUrl(member.user)} size="sm" />}
            />
          ))}
        </ResultGroup>
      )}
      {results && results.requests.length > 0 && (
        <ResultGroup title={text.requests}>
          {results.requests.map((request) => (
            <ResultRow
              key={request.id}
              href={maintenanceRequestPath(workspaceId, request.id)}
              title={request.title}
              meta={request.unit?.number ?? dictionary.maintenance.commonArea}
              end={<StagePill stage={requestStage(request)} />}
            />
          ))}
        </ResultGroup>
      )}
      {results && results.announcements.length > 0 && (
        <ResultGroup title={text.announcements}>
          {results.announcements.map((announcement) => (
            <ResultRow
              key={announcement.id}
              href={workspacePath(workspaceId, 'announcements')}
              title={announcement.title}
              meta={formatCairoDate(announcement.createdAt, locale)}
            />
          ))}
        </ResultGroup>
      )}
      {results && results.polls.length > 0 && (
        <ResultGroup title={text.polls}>
          {results.polls.map((poll) => (
            <ResultRow
              key={poll.id}
              href={pollPath(workspaceId, poll.id)}
              title={poll.question}
              meta={text.pollCloses(formatCairoDate(poll.closedAt ?? poll.closesAt, locale))}
            />
          ))}
        </ResultGroup>
      )}
    </PageReveal>
  );
}
