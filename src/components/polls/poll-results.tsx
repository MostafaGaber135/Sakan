import { RefreshCw } from 'lucide-react';
import { majorityThreshold, pollOutcome, type PollTally } from '@/lib/polls';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary } from '@/server/i18n';
import { Bar, percentOf } from '@/components/ui/bar';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';

type ResultsText = Dictionary['community']['polls']['results'];

type ResultsCardProps = {
  tally: PollTally;
  isOpen: boolean;
  myUnitsByOption: Map<string, string[]>;
};

export async function ResultsCard({ tally, isOpen, myUnitsByOption }: ResultsCardProps) {
  const text = (await getDictionary()).community.polls.results;
  const outcome = pollOutcome(tally);
  return (
    <Card aria-labelledby="results-heading">
      <CardHeader
        title={<span id="results-heading">{isOpen ? text.live : text.final}</span>}
        aside={
          isOpen && (
            <span className="flex items-center gap-1.5">
              <RefreshCw size={12} strokeWidth={1.75} aria-hidden />
              {text.updatesLive}
            </span>
          )
        }
      />
      <CardBody className="flex flex-col gap-5">
        {tally.options.map((option) => (
          <div key={option.id} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{option.label}</span>
                {myUnitsByOption.get(option.id)?.map((unitNumber) => (
                  <Pill key={unitNumber} tone="accent" className="h-5">
                    {unitNumber}
                  </Pill>
                ))}
              </span>
              <span className="flex items-center gap-3 text-sm tabular-nums">
                <span className="text-text-3">{percentOf(option.votes, tally.totalVotes)}%</span>
                <span className="w-16 text-end font-semibold">{text.units(option.votes)}</span>
              </span>
            </div>
            <Bar
              value={option.votes}
              total={tally.eligibleUnits}
              lead={outcome.leader?.id === option.id}
              large
              label={text.optionUnits(option.label, option.votes)}
            />
          </div>
        ))}
        <div className="flex justify-between border-t border-border pt-4 text-sm">
          <span className="text-text-2">
            <span className="font-semibold text-text tabular-nums">
              {text.votedOf(tally.totalVotes, tally.eligibleUnits)}
            </span>{' '}
            {text.unitsVoted(tally.eligibleUnits)}
          </span>
          <span className="text-text-3 tabular-nums">
            {text.notVoted(tally.eligibleUnits - tally.totalVotes)}
          </span>
        </div>
      </CardBody>
    </Card>
  );
}

function pluralityText(tally: PollTally, text: ResultsText) {
  const outcome = pollOutcome(tally);
  if (outcome.kind === 'none') {
    return { title: text.noVotesTitle, body: text.noVotesBody };
  }
  if (outcome.kind === 'tie') {
    const names = outcome.leaders.map((option) => option.label);
    return { title: text.tie, body: text.tieBody(names, outcome.topVotes) };
  }
  return {
    title: outcome.leader?.label ?? '',
    body: text.leaderBody(
      outcome.topVotes,
      tally.totalVotes,
      percentOf(outcome.topVotes, tally.totalVotes),
    ),
  };
}

function majorityText(tally: PollTally, isOpen: boolean, text: ResultsText) {
  const outcome = pollOutcome(tally);
  if (outcome.kind === 'majority') {
    return text.majorityReached(outcome.leader?.label ?? '', tally.eligibleUnits);
  }
  const needed = majorityThreshold(tally.eligibleUnits);
  // A closed poll can no longer gain votes, so it only says the majority was not reached.
  return isOpen
    ? text.majorityMissing(needed, tally.eligibleUnits, outcome.unitsShort)
    : text.majorityNotReached(needed, tally.eligibleUnits);
}

export async function OutcomeCards({ tally, isOpen }: { tally: PollTally; isOpen: boolean }) {
  const text = (await getDictionary()).community.polls.results;
  const outcome = pollOutcome(tally);
  const plurality = pluralityText(tally, text);
  const reached = outcome.kind === 'majority';
  const needed = majorityThreshold(tally.eligibleUnits);

  return (
    <>
      <Card aria-labelledby="plurality-heading">
        <CardHeader
          title={<span id="plurality-heading">{text.plurality}</span>}
          aside={text.mostVotes}
        />
        <CardBody className="flex flex-col gap-1.5">
          <span className="text-h2">{plurality.title}</span>
          <span className="text-sm text-text-2">{plurality.body}</span>
        </CardBody>
      </Card>
      <Card aria-labelledby="majority-heading">
        <CardHeader
          title={<span id="majority-heading">{text.majority}</span>}
          aside={text.moreThanHalf}
        />
        <CardBody className="flex flex-col gap-3">
          <Pill tone={reached ? 'success' : 'warning'} className="self-start">
            {reached ? text.reached : text.notReached}
          </Pill>
          <Bar
            value={outcome.topVotes}
            total={tally.eligibleUnits}
            tone={reached ? 'success' : 'warning'}
            label={text.barLabel(outcome.topVotes, tally.eligibleUnits, needed)}
          />
          <div className="flex justify-between text-xs text-text-3">
            <span>{text.unitsOf(outcome.topVotes, tally.eligibleUnits)}</span>
            <span>{text.needed(needed)}</span>
          </div>
          <p className="text-sm text-text-2">{majorityText(tally, isOpen, text)}</p>
        </CardBody>
      </Card>
    </>
  );
}

export async function UnitsVotedCard({
  units,
}: {
  units: { id: string; label: string; voted: boolean }[];
}) {
  const text = (await getDictionary()).community.polls.results;
  return (
    <Card aria-labelledby="units-voted-heading">
      <CardBody className="flex flex-col gap-3">
        <h2 id="units-voted-heading" className="text-sm font-semibold">
          {text.unitsThatVoted}
        </h2>
        <ul className="flex flex-wrap gap-1.5">
          {units.map((unit) => (
            <li key={unit.id}>
              <Pill tone={unit.voted ? 'success' : 'outline'}>
                <span className="sr-only">
                  {unit.voted ? text.votedPrefix : text.notVotedPrefix}
                </span>
                {unit.label}
              </Pill>
            </li>
          ))}
        </ul>
        <p className="text-xs text-text-3">{text.secret}</p>
      </CardBody>
    </Card>
  );
}
