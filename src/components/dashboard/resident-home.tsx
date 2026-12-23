import Link from 'next/link';
import { DoorClosed, Pin } from 'lucide-react';
import type { loadResidentHome } from '@/server/dashboard';
import {
  formatCairoDateTime,
  formatCairoDayMonth,
  formatCairoDayMonthTime,
  formatPeriodMonth,
} from '@/lib/format';
import { requestStage } from '@/lib/maintenance-list';
import { maintenanceRequestPath, pollPath, unitStatementPath, workspacePath } from '@/lib/paths';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ActiveRequestsCard } from '@/components/maintenance/active-requests-card';
import { MyUnitCard } from './my-unit-card';
import { getDictionary, getLocale } from '@/server/i18n';
import { VoteNeededCard } from './vote-needed-card';

type ResidentHomeData = Awaited<ReturnType<typeof loadResidentHome>>;

export async function ResidentHome({
  workspaceId,
  data,
}: {
  workspaceId: string;
  data: ResidentHomeData;
}) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.dashboard.resident;
  const month = formatPeriodMonth(data.period, locale);

  const unitCards =
    data.units.length === 0 ? (
      <Card>
        <EmptyState icon={DoorClosed} title={text.noUnitTitle} body={text.noUnitBody} />
      </Card>
    ) : (
      data.units.map((unit) => (
        <MyUnitCard
          key={unit.id}
          number={unit.label}
          balance={unit.balance}
          isRepresentative={unit.isRepresentative}
          currentMonth={month}
          statementHref={unitStatementPath(workspaceId, unit.id)}
        />
      ))
    );
  const votes = data.pollsAwaitingVote.map((poll) => (
    <VoteNeededCard
      key={poll.id}
      question={poll.question}
      meta={text.pollMeta(
        formatCairoDayMonth(poll.closesAt, locale),
        poll.tally.totalVotes,
        poll.tally.eligibleUnits,
      )}
      href={pollPath(workspaceId, poll.id)}
    />
  ));
  const requests = data.units.length > 0 && (
    <ActiveRequestsCard
      title={text.yourRequests}
      allHref={workspacePath(workspaceId, 'maintenance')}
      allLabel={text.all}
      items={data.requests.map((request) => ({
        id: request.id,
        href: maintenanceRequestPath(workspaceId, request.id),
        title: request.title,
        stage: requestStage(request),
        priority: request.priority,
        meta: text.requestMeta(
          request.assignedTo?.name ?? text.notAssigned,
          formatCairoDayMonthTime(request.updatedAt, locale),
        ),
      }))}
      empty={<p className="px-5 py-4 text-sm text-text-3">{text.noOpenRequests}</p>}
    />
  );
  const pinned = data.pinned.length > 0 && (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-text-2">{text.pinned}</h2>
      <Card>
        <ul>
          {data.pinned.map((announcement) => (
            <li key={announcement.id} className="border-b border-border last:border-b-0">
              <Link
                href={workspacePath(workspaceId, 'announcements')}
                className="flex gap-3 px-4 py-3 text-text no-underline hover:bg-surface-2"
              >
                <Pin size={18} strokeWidth={2} aria-hidden className="mt-0.5 text-text-3" />
                <span>
                  <span className="block text-base font-medium">{announcement.title}</span>
                  <span className="block text-xs text-text-3">
                    {formatCairoDateTime(announcement.createdAt, locale)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
  const hasSide = votes.length > 0 || Boolean(pinned);

  // Two columns on wide screens, like the admin dashboard: the units and requests on the wider
  // side, votes and pinned news beside them. On phones the columns dissolve ("contents") and the
  // order keeps what needs the resident first: units, votes, requests, then pinned news.
  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <div className="flex flex-col gap-4">{unitCards}</div>
        {hasSide ? <div className="order-2 lg:order-none">{requests}</div> : null}
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        {votes.length > 0 && (
          <div className="order-1 flex flex-col gap-4 lg:order-none">{votes}</div>
        )}
        {!hasSide && requests}
        {pinned && <div className="order-3 lg:order-none">{pinned}</div>}
      </div>
    </div>
  );
}
