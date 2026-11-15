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
import type { Dictionary } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';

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

type RowText = Dictionary['community']['polls']['row'];

const OUTCOME_TONES: Record<PollOutcomeKind, PillTone> = {
  majority: 'success',
  plurality: 'neutral',
  tie: 'warning',
  none: 'outline',
};

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="hidden w-45 shrink-0 flex-col gap-0.5 md:flex">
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
        prefetch={false}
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

function VotePill({ status, text }: { status: MyVoteStatus; text: RowText }) {
  if (status === 'needed') {
    return (
      <Pill tone="accent" className="w-[110px] justify-center">
        {text.voteNeeded}
      </Pill>
    );
  }
  if (status === 'voted') {
    return (
      <Pill tone="success" icon={Check} className="w-[110px] justify-center">
        {text.youVoted}
      </Pill>
    );
  }
  return <span className="hidden w-[110px] md:block" />;
}

function leaderText(row: PollRow, text: RowText) {
  const outcome = pollOutcome(row.tally);
  if (outcome.kind === 'none') {
    return text.noVotesYet;
  }
  if (outcome.kind === 'tie') {
    return text.tieEach(outcome.topVotes);
  }
  return `${outcome.leader?.label} · ${outcome.topVotes}`;
}

export async function OpenPollRow({ row }: { row: PollRow }) {
  const { totalVotes, eligibleUnits } = row.tally;
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.community.polls.row;
  return (
    <RowLink href={row.href}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-h3">{row.question}</span>
        <span className="text-sm text-text-3">
          {text.closes(formatCairoDateTime(row.closesAt, locale), row.creatorName)}
        </span>
        <span className="flex flex-col gap-1.5 md:hidden">
          <Bar value={totalVotes} total={eligibleUnits} label={text.unitsVoted} />
          <span className="text-xs text-text-3">
            {text.mobileMeta(totalVotes, eligibleUnits, formatCairoDayMonth(row.closesAt, locale))}
          </span>
        </span>
      </div>
      <div className="hidden w-50 shrink-0 flex-col gap-1.5 md:flex">
        <span className="flex justify-between text-xs">
          <span className="text-text-2">{text.votedOf(totalVotes, eligibleUnits)}</span>
          <span className="text-text-3 tabular-nums">{percentOf(totalVotes, eligibleUnits)}%</span>
        </span>
        <Bar value={totalVotes} total={eligibleUnits} label={text.unitsVoted} />
      </div>
      <Stat label={text.leading}>{leaderText(row, text)}</Stat>
      <VotePill status={row.myVote} text={text} />
    </RowLink>
  );
}

function resultText(row: PollRow, text: RowText) {
  const outcome = pollOutcome(row.tally);
  if (!outcome.leader) {
    return outcome.kind === 'tie' ? text.tieEach(outcome.topVotes) : text.noVotes;
  }
  const suffix = outcome.kind === 'majority' ? text.ofTotal(row.tally.eligibleUnits) : '';
  return `${outcome.leader.label} · ${outcome.topVotes}${suffix}`;
}

export async function ClosedPollRow({ row }: { row: PollRow }) {
  const outcome = pollOutcome(row.tally);
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.community.polls.row;
  const when = formatCairoDateTime(closingTime(row), locale);
  return (
    <RowLink href={row.href}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-h3 text-text-2">{row.question}</span>
        <span className="text-sm text-text-3">
          {closedEarly(row) ? text.closedEarly(when) : text.closedOn(when)}
        </span>
        <span className="text-xs text-text-3 md:hidden">{resultText(row, text)}</span>
      </div>
      <Stat label={text.turnout}>
        <span className="font-normal">
          {text.unitsOf(row.tally.totalVotes, row.tally.eligibleUnits)}
        </span>
      </Stat>
      <Stat label={text.result}>{resultText(row, text)}</Stat>
      <Pill tone={OUTCOME_TONES[outcome.kind]} className={cx('w-[110px] justify-center')}>
        {text.outcomes[outcome.kind]}
      </Pill>
    </RowLink>
  );
}
