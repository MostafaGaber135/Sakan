import { withUnitLabels } from '@/lib/unit-label';
import { PageReveal } from '@/components/motion/page-reveal';
import { notFound } from 'next/navigation';
import { Lock } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { getPollResults, listUnitRepresentatives, listVotingUnits } from '@/server/services/poll';
import { formatCairoDateTime, formatCairoDayMonthTime } from '@/lib/format';
import { can } from '@/lib/permissions';
import { workspacePath } from '@/lib/paths';
import { closedEarly, closingTime } from '@/lib/polls';
import type { Dictionary, Locale } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';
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

type DetailText = Dictionary['community']['polls']['detail'];

function closedTitle({ poll, closedByName }: Results, text: DetailText, locale: Locale) {
  const when = formatCairoDateTime(closingTime(poll), locale);
  if (!closedEarly(poll)) {
    return text.closedOn(when);
  }
  return closedByName ? text.closedEarlyBy(when, closedByName) : text.closedEarly(when);
}

function closeSummary({ poll, tally }: Results, text: DetailText, locale: Locale) {
  const missing = tally.eligibleUnits - tally.totalVotes;
  return text.closeSummary(
    tally.totalVotes,
    tally.eligibleUnits,
    missing,
    formatCairoDateTime(poll.closesAt, locale),
  );
}

export default async function PollPage({
  params,
}: PageProps<'/workspaces/[workspaceId]/polls/[pollId]'>) {
  const { workspaceId, pollId } = await params;
  const { membership } = await requireMember(workspaceId);

  const [results, votingUnits, representatives, dictionary, locale] = await Promise.all([
    getPollResults(workspaceId, pollId),
    listVotingUnits(workspaceId, membership.userId),
    listUnitRepresentatives(workspaceId, membership.userId),
    getDictionary(),
    getLocale(),
  ]);
  const text = dictionary.community.polls;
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
      <MobileHeader title={text.detail.mobileTitle} backHref={listPath} />
      <PageHeader
        crumbs={[{ label: text.title, href: listPath }, { label: crumbLabel(poll.question) }]}
        title={poll.question}
        description={
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <Pill tone={isOpen ? 'success' : 'neutral'} dot>
              {isOpen ? text.detail.votingOpen : text.detail.closed}
            </Pill>
            <span className="text-sm text-text-3">
              {isOpen
                ? text.detail.closes(formatCairoDateTime(poll.closesAt, locale))
                : text.detail.closedAt(formatCairoDateTime(closingTime(poll), locale))}{' '}
              {text.detail.by(poll.createdBy.name)}
            </span>
          </span>
        }
        actions={
          isOpen &&
          canManage && (
            <ClosePollButton
              workspaceId={workspaceId}
              pollId={poll.id}
              summary={closeSummary(results, text.detail, locale)}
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
                  changeUntil={formatCairoDayMonthTime(poll.closesAt, locale)}
                  currentVote={
                    vote
                      ? {
                          optionId: vote.optionId,
                          optionLabel: optionLabels.get(vote.optionId) ?? '',
                          recordedAt: formatCairoDateTime(vote.updatedAt, locale),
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
                    ? text.detail.votesFor(unit.representativeName, unit.unitNumber)
                    : text.detail.noRepresentative(unit.unitNumber)
                }
                body={text.detail.representativeBody}
              />
            ))}

          {!isOpen && (
            <Alert
              tone="neutral"
              icon={Lock}
              title={closedTitle(results, text.detail, locale)}
              body={text.detail.final}
            />
          )}

          <ResultsCard tally={tally} isOpen={isOpen} myUnitsByOption={myUnitsByOption} />
        </div>

        <aside className="flex w-full flex-[1_1_320px] flex-col gap-4 lg:max-w-95">
          <OutcomeCards tally={tally} isOpen={isOpen} />
          <UnitsVotedCard
            units={withUnitLabels(units).map((unit) => ({
              id: unit.id,
              label: unit.label,
              voted: voteByUnit.has(unit.id),
            }))}
          />
        </aside>
      </div>
    </PageReveal>
  );
}
