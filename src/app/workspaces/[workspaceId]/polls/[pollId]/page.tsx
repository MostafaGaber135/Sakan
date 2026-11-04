import { PageReveal } from '@/components/motion/page-reveal';
import { notFound } from 'next/navigation';
import { Lock } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { getPollResults, listUnitRepresentatives, listVotingUnits } from '@/server/services/poll';
import { formatCairoDateTime, formatCairoDayMonthTime } from '@/lib/format';
import { can } from '@/lib/permissions';
import { workspacePath } from '@/lib/paths';
import { closedEarly, closingTime } from '@/lib/polls';
import { pluralize } from '@/lib/text';
import { Alert } from '@/components/ui/alert';
import { PageHeader } from '@/components/ui/page-header';
import { Pill } from '@/components/ui/pill';
import { MobileHeader } from '@/components/shell/mobile-header';
import { LiveRefresh } from '@/components/live-refresh';
import { BallotCard } from '@/components/polls/ballot-card';
import { ClosePollButton } from '@/components/polls/close-poll-button';
import { OutcomeCards, ResultsCard, UnitsVotedCard } from '@/components/polls/poll-results';

type Results = NonNullable<Awaited<ReturnType<typeof getPollResults>>>;

const CRUMB_WORDS = 3;

function crumbLabel(question: string) {
  const words = question.replace(/\?$/, '').split(/\s+/);
  return words.length > CRUMB_WORDS ? `${words.slice(0, CRUMB_WORDS).join(' ')}…` : words.join(' ');
}

function closedTitle({ poll, closedByName }: Results) {
  const when = formatCairoDateTime(closingTime(poll));
  if (!closedEarly(poll)) {
    return `Voting closed on ${when}`;
  }
  return closedByName
    ? `Voting closed early on ${when} by ${closedByName}`
    : `Voting closed early on ${when}`;
}

function closeSummary({ poll, tally }: Results) {
  const missing = tally.eligibleUnits - tally.totalVotes;
  return `${tally.totalVotes} of ${tally.eligibleUnits} units have voted. The ${pluralize(missing, 'unit')} that haven't can't vote after this, and the results become final. It was due to close on ${formatCairoDateTime(poll.closesAt)}.`;
}

export default async function PollPage({
  params,
}: PageProps<'/workspaces/[workspaceId]/polls/[pollId]'>) {
  const { workspaceId, pollId } = await params;
  const { membership } = await requireMember(workspaceId);

  const [results, votingUnits, representatives] = await Promise.all([
    getPollResults(workspaceId, pollId),
    listVotingUnits(workspaceId, membership.userId),
    listUnitRepresentatives(workspaceId, membership.userId),
  ]);
  if (!results) {
    notFound();
  }

  const { poll, tally, isOpen, units } = results;
  const canManage = can(membership.role, 'polls:manage');
  const listPath = workspacePath(workspaceId, 'polls');
  const optionLabels = new Map(poll.options.map((option) => [option.id, option.label]));
  const voteByUnit = new Map(poll.votes.map((vote) => [vote.unitId, vote]));
  const myUnitsByOption = new Map<string, string[]>();
  for (const unit of votingUnits) {
    const vote = voteByUnit.get(unit.id);
    if (vote) {
      myUnitsByOption.set(vote.optionId, [
        ...(myUnitsByOption.get(vote.optionId) ?? []),
        unit.number,
      ]);
    }
  }

  return (
    <PageReveal>
      {isOpen && <LiveRefresh />}
      <MobileHeader title="Poll" backHref={listPath} />
      <PageHeader
        crumbs={[{ label: 'Polls', href: listPath }, { label: crumbLabel(poll.question) }]}
        title={poll.question}
        description={
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <Pill tone={isOpen ? 'success' : 'neutral'} dot>
              {isOpen ? 'Voting open' : 'Closed'}
            </Pill>
            <span className="text-sm text-text-3">
              {isOpen
                ? `Closes ${formatCairoDateTime(poll.closesAt)}`
                : `Closed ${formatCairoDateTime(closingTime(poll))}`}{' '}
              · by {poll.createdBy.name}
            </span>
          </span>
        }
        actions={
          isOpen &&
          canManage && (
            <ClosePollButton
              workspaceId={workspaceId}
              pollId={poll.id}
              summary={closeSummary(results)}
            />
          )
        }
      />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          {poll.description && (
            <p className="max-w-180 text-lg whitespace-pre-wrap text-text-2">{poll.description}</p>
          )}

          {isOpen &&
            votingUnits.map((unit) => {
              const vote = voteByUnit.get(unit.id);
              return (
                <BallotCard
                  key={unit.id}
                  workspaceId={workspaceId}
                  pollId={poll.id}
                  unit={unit}
                  options={poll.options}
                  changeUntil={formatCairoDayMonthTime(poll.closesAt)}
                  currentVote={
                    vote
                      ? {
                          optionId: vote.optionId,
                          optionLabel: optionLabels.get(vote.optionId) ?? '',
                          recordedAt: formatCairoDateTime(vote.updatedAt),
                        }
                      : null
                  }
                />
              );
            })}

          {isOpen &&
            representatives.map((unit) => (
              <Alert
                key={unit.unitNumber}
                tone="info"
                title={
                  unit.representativeName
                    ? `${unit.representativeName} votes for ${unit.unitNumber}`
                    : `${unit.unitNumber} has no representative yet`
                }
                body="Each unit has one vote, cast by its representative. You can follow the results here."
              />
            ))}

          {!isOpen && (
            <Alert
              tone="neutral"
              icon={Lock}
              title={closedTitle(results)}
              body="These are the final results."
            />
          )}

          <ResultsCard tally={tally} isOpen={isOpen} myUnitsByOption={myUnitsByOption} />
        </div>

        <aside className="flex w-full flex-[1_1_320px] flex-col gap-4 lg:max-w-95">
          <OutcomeCards tally={tally} />
          <UnitsVotedCard
            units={units.map((unit) => ({ number: unit.number, voted: voteByUnit.has(unit.id) }))}
          />
        </aside>
      </div>
    </PageReveal>
  );
}
