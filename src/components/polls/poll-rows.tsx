import Link from 'next/link';
import type { ReactNode } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { formatCairoDateTime, formatCairoDayMonth } from '@/lib/format';
import {
  closedEarly,
  closingTime,
  pollOutcome,
  type MyVoteStatus,
  type PollOutcomeKind,
  type PollTally,
} from '@/lib/polls';
import { Bar, percentOf } from '@/components/ui/bar';
import { Pill, type PillTone } from '@/components/ui/pill';

export type PollRow = {
  id: string;
  href: string;
  question: string;
  creatorName: string;
  closesAt: Date;
  closedAt: Date | null;
  tally: PollTally;
  myVote: MyVoteStatus;
};

const OUTCOME_LOOK: Record<PollOutcomeKind, { label: string; tone: PillTone }> = {
  majority: { label: 'Majority', tone: 'success' },
  plurality: { label: 'Plurality', tone: 'neutral' },
  tie: { label: 'Tie', tone: 'warning' },
  none: { label: 'No votes', tone: 'outline' },
};

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="hidden w-[180px] shrink-0 flex-col gap-0.5 md:flex">
      <span className="text-xs text-text-3">{label}</span>
      <span className="truncate text-sm font-medium">{children}</span>
    </div>
  );
}

function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li className="border-b border-border last:border-b-0">
      <Link
        href={href}
        className="flex items-center gap-4 px-5 py-[18px] text-text no-underline hover:bg-surface-2"
      >
        {children}
        <ChevronRight
          size={16}
          strokeWidth={1.75}
          aria-hidden
          className="icon-flip shrink-0 text-text-3"
        />
      </Link>
    </li>
  );
}

function VotePill({ status }: { status: MyVoteStatus }) {
  if (status === 'needed') {
    return (
      <Pill tone="accent" className="w-[110px] justify-center">
        Vote needed
      </Pill>
    );
  }
  if (status === 'voted') {
    return (
      <Pill tone="success" icon={Check} className="w-[110px] justify-center">
        You voted
      </Pill>
    );
  }
  return <span className="hidden w-[110px] md:block" />;
}

function leaderText(row: PollRow) {
  const outcome = pollOutcome(row.tally);
  if (outcome.kind === 'none') {
    return 'No votes yet';
  }
  if (outcome.kind === 'tie') {
    return `Tie · ${outcome.topVotes} each`;
  }
  return `${outcome.leader?.label} · ${outcome.topVotes}`;
}

export function OpenPollRow({ row }: { row: PollRow }) {
  const { totalVotes, eligibleUnits } = row.tally;
  return (
    <RowLink href={row.href}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-h3">{row.question}</span>
        <span className="text-sm text-text-3">
          Closes {formatCairoDateTime(row.closesAt)} · by {row.creatorName}
        </span>
        <span className="flex flex-col gap-1.5 md:hidden">
          <Bar value={totalVotes} total={eligibleUnits} label="Units that voted" />
          <span className="text-xs text-text-3">
            {totalVotes} of {eligibleUnits} units · closes {formatCairoDayMonth(row.closesAt)}
          </span>
        </span>
      </div>
      <div className="hidden w-[200px] shrink-0 flex-col gap-1.5 md:flex">
        <span className="flex justify-between text-xs">
          <span className="text-text-2">
            {totalVotes} of {eligibleUnits} units voted
          </span>
          <span className="text-text-3 tabular-nums">{percentOf(totalVotes, eligibleUnits)}%</span>
        </span>
        <Bar value={totalVotes} total={eligibleUnits} label="Units that voted" />
      </div>
      <Stat label="Leading">{leaderText(row)}</Stat>
      <VotePill status={row.myVote} />
    </RowLink>
  );
}

function resultText(row: PollRow) {
  const outcome = pollOutcome(row.tally);
  if (!outcome.leader) {
    return outcome.kind === 'tie' ? `Tie · ${outcome.topVotes} each` : 'No votes';
  }
  const suffix = outcome.kind === 'majority' ? ` of ${row.tally.eligibleUnits}` : '';
  return `${outcome.leader.label} · ${outcome.topVotes}${suffix}`;
}

export function ClosedPollRow({ row }: { row: PollRow }) {
  const outcome = pollOutcome(row.tally);
  const look = OUTCOME_LOOK[outcome.kind];
  const when = formatCairoDateTime(closingTime(row));
  return (
    <RowLink href={row.href}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-h3 text-text-2">{row.question}</span>
        <span className="text-sm text-text-3">
          {closedEarly(row) ? `Closed early ${when}` : `Closed ${when}`}
        </span>
        <span className="text-xs text-text-3 md:hidden">{resultText(row)}</span>
      </div>
      <Stat label="Turnout">
        <span className="font-normal">
          {row.tally.totalVotes} of {row.tally.eligibleUnits} units
        </span>
      </Stat>
      <Stat label="Result">{resultText(row)}</Stat>
      <Pill tone={look.tone} className={cx('w-[110px] justify-center')}>
        {look.label}
      </Pill>
    </RowLink>
  );
}
