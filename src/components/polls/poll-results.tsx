import { RefreshCw } from 'lucide-react';
import { majorityThreshold, pollOutcome, type PollTally } from '@/lib/polls';
import { pluralize } from '@/lib/text';
import { Bar, percentOf } from '@/components/ui/bar';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';

type ResultsCardProps = {
  tally: PollTally;
  isOpen: boolean;
  myUnitsByOption: Map<string, string[]>;
};

export function ResultsCard({ tally, isOpen, myUnitsByOption }: ResultsCardProps) {
  const outcome = pollOutcome(tally);
  return (
    <Card aria-labelledby="results-heading">
      <CardHeader
        title={<span id="results-heading">{isOpen ? 'Live results' : 'Final results'}</span>}
        aside={
          isOpen && (
            <span className="flex items-center gap-1.5">
              <RefreshCw size={12} strokeWidth={1.75} aria-hidden />
              Updates live · counted per unit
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
                <span className="w-16 text-end font-semibold">
                  {pluralize(option.votes, 'unit')}
                </span>
              </span>
            </div>
            <Bar
              value={option.votes}
              total={tally.eligibleUnits}
              lead={outcome.leader?.id === option.id}
              large
              label={`${option.label}: ${pluralize(option.votes, 'unit')}`}
            />
          </div>
        ))}
        <div className="flex justify-between border-t border-border pt-4 text-sm">
          <span className="text-text-2">
            <span className="font-semibold text-text tabular-nums">
              {tally.totalVotes} of {tally.eligibleUnits}
            </span>{' '}
            units voted
          </span>
          <span className="text-text-3 tabular-nums">
            {tally.eligibleUnits - tally.totalVotes} haven&apos;t voted
          </span>
        </div>
      </CardBody>
    </Card>
  );
}

function pluralityText(tally: PollTally) {
  const outcome = pollOutcome(tally);
  if (outcome.kind === 'none') {
    return { title: 'No votes yet', body: 'The leading option appears after the first vote.' };
  }
  if (outcome.kind === 'tie') {
    const names = outcome.leaders.map((option) => option.label).join(' and ');
    return { title: 'Tie', body: `${names} have ${pluralize(outcome.topVotes, 'unit')} each.` };
  }
  return {
    title: outcome.leader?.label ?? '',
    body: `${outcome.topVotes} of ${pluralize(tally.totalVotes, 'vote')} cast · ${percentOf(outcome.topVotes, tally.totalVotes)}% of voters.`,
  };
}

function majorityText(tally: PollTally) {
  const outcome = pollOutcome(tally);
  const needed = majorityThreshold(tally.eligibleUnits);
  if (outcome.kind === 'majority') {
    return `${outcome.leader?.label} has more than half of all ${tally.eligibleUnits} units.`;
  }
  const more = outcome.unitsShort;
  return `No option has ${needed} of ${tally.eligibleUnits} units yet. ${more} more ${more === 1 ? 'unit is' : 'units are'} needed for the leading option.`;
}

export function OutcomeCards({ tally }: { tally: PollTally }) {
  const outcome = pollOutcome(tally);
  const plurality = pluralityText(tally);
  const reached = outcome.kind === 'majority';
  const needed = majorityThreshold(tally.eligibleUnits);

  return (
    <>
      <Card aria-labelledby="plurality-heading">
        <CardHeader title={<span id="plurality-heading">Plurality</span>} aside="Most votes" />
        <CardBody className="flex flex-col gap-1.5">
          <span className="text-h2">{plurality.title}</span>
          <span className="text-sm text-text-2">{plurality.body}</span>
        </CardBody>
      </Card>
      <Card aria-labelledby="majority-heading">
        <CardHeader
          title={<span id="majority-heading">Absolute majority</span>}
          aside="More than half of all units"
        />
        <CardBody className="flex flex-col gap-3">
          <Pill tone={reached ? 'success' : 'warning'} className="self-start">
            {reached ? 'Reached' : 'Not reached'}
          </Pill>
          <Bar
            value={outcome.topVotes}
            total={tally.eligibleUnits}
            tone={reached ? 'success' : 'warning'}
            label={`${outcome.topVotes} of ${tally.eligibleUnits} units, ${needed} needed`}
          />
          <div className="flex justify-between text-xs text-text-3">
            <span>
              {outcome.topVotes} of {tally.eligibleUnits} units
            </span>
            <span>{needed} needed</span>
          </div>
          <p className="text-sm text-text-2">{majorityText(tally)}</p>
        </CardBody>
      </Card>
    </>
  );
}

export function UnitsVotedCard({ units }: { units: { number: string; voted: boolean }[] }) {
  return (
    <Card aria-labelledby="units-voted-heading">
      <CardBody className="flex flex-col gap-3">
        <h2 id="units-voted-heading" className="text-sm font-semibold">
          Units that voted
        </h2>
        <ul className="flex flex-wrap gap-1.5">
          {units.map((unit) => (
            <li key={unit.number}>
              <Pill tone={unit.voted ? 'success' : 'outline'}>
                <span className="sr-only">{unit.voted ? 'Voted: ' : 'Not voted: '}</span>
                {unit.number}
              </Pill>
            </li>
          ))}
        </ul>
        <p className="text-xs text-text-3">Which option each unit chose is not shown.</p>
      </CardBody>
    </Card>
  );
}
