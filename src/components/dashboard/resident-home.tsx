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

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {data.units.length === 0 ? (
        <Card>
          <EmptyState
            icon={DoorClosed}
            title={text.noUnitTitle}
            body={text.noUnitBody}
          />
        </Card>
      ) : (
        data.units.map((unit) => (
          <MyUnitCard
            key={unit.id}
            number={unit.number}
            balance={unit.balance}
            isRepresentative={unit.isRepresentative}
            currentMonth={month}
            statementHref={unitStatementPath(workspaceId, unit.id)}
          />
        ))
      )}
      {data.pollsAwaitingVote.map((poll) => (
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
      ))}
      {data.units.length > 0 && (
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
          empty={
            <p className="px-5 py-4 text-sm text-text-3">
              {text.noOpenRequests}
            </p>
          }
        />
      )}
      {data.pinned.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="pt-2 text-sm font-medium text-text-2">{text.pinned}</h2>
          <Card>
            <ul>
              {data.pinned.map((announcement) => (
                <li key={announcement.id} className="border-b border-border last:border-b-0">
                  <Link
                    href={workspacePath(workspaceId, 'announcements')}
                    className="flex gap-3 px-4 py-3 text-text no-underline hover:bg-surface-2"
                  >
                    <Pin size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 text-text-3" />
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
      )}
    </div>
  );
}
