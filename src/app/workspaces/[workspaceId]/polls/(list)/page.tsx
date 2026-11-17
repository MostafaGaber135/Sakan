import { PageReveal } from '@/components/motion/page-reveal';
import { Plus, Vote } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { listPollSummaries } from '@/server/services/poll';
import { cairoToday } from '@/lib/dates';
import { can } from '@/lib/permissions';
import { pollPath, workspacePath } from '@/lib/paths';
import { defaultClosingInput } from '@/lib/polls';
import { firstParam, withParams } from '@/lib/search-params';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { CommunityTabs } from '@/components/shell/community-tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { Pagination } from '@/components/ui/pagination';
import { PAGE_PARAM, paginate, parsePage } from '@/lib/pagination';
import { NewPollDialog } from '@/components/polls/new-poll-dialog';
import { ClosedPollRow, OpenPollRow, type PollRow } from '@/components/polls/poll-rows';
import { DIALOG_PARAM, NEW_POLL_DIALOG } from '@/lib/dialogs';
import { getDictionary } from '@/server/i18n';

export default async function PollsPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/polls'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { membership } = await requireMember(workspaceId);
  const canManage = can(membership.role, 'polls:manage');
  const now = new Date();

  const [summaries, dictionary] = await Promise.all([
    listPollSummaries(workspaceId, membership.userId, now),
    getDictionary(),
  ]);
  const text = dictionary.community.polls;
  const rows = summaries.map((poll) => ({
    row: {
      id: poll.id,
      href: pollPath(workspaceId, poll.id),
      question: poll.question,
      creatorName: poll.createdBy.name,
      closesAt: poll.closesAt,
      closedAt: poll.closedAt,
      tally: poll.tally,
      myVote: poll.myVote,
    } satisfies PollRow,
    isOpen: poll.isOpen,
  }));
  const open = rows.filter((poll) => poll.isOpen).map((poll) => poll.row);
  const closed = rows.filter((poll) => !poll.isOpen).map((poll) => poll.row);
  const closedPage = paginate(closed, parsePage(firstParam(search, PAGE_PARAM)));
  const showClosedOnly = firstParam(search, 'view') === 'closed';
  const basePath = workspacePath(workspaceId, 'polls');
  const eligibleUnits = summaries[0]?.tally.eligibleUnits ?? 0;
  const newPollHref = withParams(basePath, search, { [DIALOG_PARAM]: NEW_POLL_DIALOG });

  return (
    <PageReveal>
      <MobileHeader
        title={dictionary.community.mobileCommunity}
        action={
          canManage && (
            <ButtonLink
              href={newPollHref}
              variant="ghost"
              iconOnly
              icon={Plus}
              aria-label={text.newPoll}
              scroll={false}
            />
          )
        }
      />
      <CommunityTabs workspaceId={workspaceId} active="polls" openPolls={open.length} />
      <div className="hidden md:block">
        <PageHeader
          title={text.title}
          description={text.description}
          actions={
            canManage && (
              <ButtonLink href={newPollHref} variant="primary" icon={Plus} scroll={false}>
                {text.newPoll}
              </ButtonLink>
            )
          }
        />
      </div>
      {canManage && (
        <NewPollDialog
          workspaceId={workspaceId}
          today={cairoToday(now)}
          defaultClosesAt={defaultClosingInput(now)}
        />
      )}

      <Tabs
        label={text.title}
        items={[
          { href: basePath, label: text.open, count: open.length, active: !showClosedOnly },
          {
            href: `${basePath}?view=closed`,
            label: text.closed,
            count: closed.length,
            active: showClosedOnly,
          },
        ]}
      />

      {!showClosedOnly &&
        (open.length > 0 ? (
          <Card>
            <ul>
              {open.map((row) => (
                <OpenPollRow key={row.id} row={row} />
              ))}
            </ul>
          </Card>
        ) : (
          <Card>
            <EmptyState
              icon={Vote}
              title={text.noOpenTitle}
              body={canManage ? text.noOpenManager : text.noOpenMember}
              action={
                // On a computer the page header already has this button; phones only get a "+".
                canManage && (
                  <span className="md:hidden">
                    <ButtonLink
                      href={newPollHref}
                      variant="primary"
                      size="sm"
                      icon={Plus}
                      scroll={false}
                    >
                      {text.newPoll}
                    </ButtonLink>
                  </span>
                )
              }
            />
          </Card>
        ))}

      {closed.length > 0 && (
        <section aria-labelledby="closed-heading" className="flex flex-col gap-3">
          {!showClosedOnly && (
            <h2 id="closed-heading" className="text-sm font-semibold text-text-2">
              {text.closed}
            </h2>
          )}
          <Card aria-labelledby={showClosedOnly ? undefined : 'closed-heading'}>
            <ul>
              {closedPage.items.map((row) => (
                <ClosedPollRow key={row.id} row={row} />
              ))}
            </ul>
            <Pagination
              page={closedPage}
              hrefFor={(number) => withParams(basePath, search, { [PAGE_PARAM]: String(number) })}
              noun={text.noun}
            />
          </Card>
          <p className="text-sm text-text-3">{text.explainer(eligibleUnits)}</p>
        </section>
      )}
      {showClosedOnly && closed.length === 0 && (
        <Card>
          <EmptyState icon={Vote} title={text.noClosed} />
        </Card>
      )}
    </PageReveal>
  );
}
