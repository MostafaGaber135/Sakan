import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { getPollResults, listVotingUnits } from '@/server/services/poll';
import { closePollAction, voteAction } from '@/server/actions/poll';
import { FormShell } from '@/components/form-shell';
import { ActionButton } from '@/components/units/action-button';
import { LiveRefresh } from '@/components/live-refresh';

type PollPageProps = {
  params: Promise<{ workspaceId: string; pollId: string }>;
};

function formatCairo(date: Date) {
  return date.toLocaleString('en-GB', {
    timeZone: 'Africa/Cairo',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default async function PollPage({ params }: PollPageProps) {
  const { workspaceId, pollId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);

  const [results, votingUnits] = await Promise.all([
    getPollResults(workspaceId, pollId),
    listVotingUnits(workspaceId, membership.userId),
  ]);
  if (!results) {
    notFound();
  }

  const { poll, tally, isOpen } = results;
  const canManage = can(membership.role, 'polls:manage');
  const winner = tally.options.find((option) => option.id === tally.winnerId);
  const voteByUnit = new Map(poll.votes.map((vote) => [vote.unitId, vote.optionId]));

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      {isOpen && <LiveRefresh />}

      <div>
        <Link
          href={`/workspaces/${workspaceId}/polls`}
          className="mb-6 inline-block text-sm underline"
        >
          {workspace.name} · Polls
        </Link>
        <h1 className="text-2xl font-bold">{poll.question}</h1>
        <p className="text-sm text-gray-500">
          {isOpen ? `Open until ${formatCairo(poll.closesAt)}` : 'Closed'} · by{' '}
          {poll.createdBy.name}
        </p>
        {poll.description && (
          <p className="mt-2 whitespace-pre-wrap text-sm">{poll.description}</p>
        )}
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Results {isOpen && '(live)'}</h2>
          <p className="text-sm text-gray-500">
            {tally.totalVotes} of {tally.eligibleUnits} units voted
          </p>
        </div>

        {tally.options.map((option) => {
          const percent =
            tally.totalVotes === 0 ? 0 : Math.round((option.votes * 100) / tally.totalVotes);
          return (
            <div key={option.id} className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>{option.label}</span>
                <span>
                  {option.votes} · {percent}%
                </span>
              </div>
              <div className="h-2 rounded bg-gray-700">
                <div className="h-2 rounded bg-white" style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })}

        <p className="text-sm">
          {winner
            ? `${isOpen ? 'Leading' : 'Result'}: ${winner.label}${
                tally.hasMajority
                  ? ' (a majority of all units)'
                  : ' (most votes, but not a majority of all units)'
              }`
            : tally.totalVotes === 0
              ? 'No votes yet.'
              : 'Tie, no option is ahead.'}
        </p>
      </section>

      {isOpen && votingUnits.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Your vote</h2>
          {votingUnits.map((unit) => (
            <div key={unit.id} className="space-y-2 rounded-lg border p-4">
              <p className="text-sm font-medium">
                {unit.building.name} · Unit {unit.number}
              </p>
              <FormShell
                action={voteAction.bind(null, workspaceId, poll.id)}
                submitLabel={voteByUnit.has(unit.id) ? 'Change vote' : 'Vote'}
                resetOnSuccess={false}
              >
                <input type="hidden" name="unitId" value={unit.id} />
                {tally.options.map((option) => (
                  <label key={option.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="optionId"
                      value={option.id}
                      defaultChecked={voteByUnit.get(unit.id) === option.id}
                    />
                    {option.label}
                  </label>
                ))}
              </FormShell>
            </div>
          ))}
        </section>
      )}

      {isOpen && votingUnits.length === 0 && (
        <p className="text-sm text-gray-500">
          Only unit representatives can vote. Ask an admin if you should represent your unit.
        </p>
      )}

      {isOpen && canManage && (
        <ActionButton
          action={closePollAction.bind(null, workspaceId, poll.id)}
          label="Close poll now"
          pendingLabel="Closing..."
          className="text-sm text-red-600"
        />
      )}
    </main>
  );
}