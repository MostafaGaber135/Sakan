import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { isPollOpen } from '@/lib/polls';
import { toCairoLocalInput } from '@/lib/dates';
import { listPolls } from '@/server/services/poll';
import { createPollAction } from '@/server/actions/poll';
import { FormShell } from '@/components/form-shell';

type PollsPageProps = {
  params: Promise<{ workspaceId: string }>;
};

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default async function PollsPage({ params }: PollsPageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);
  const canManage = can(membership.role, 'polls:manage');

  const polls = await listPolls(workspaceId);
  const now = new Date();
  const defaultClosesAt = toCairoLocalInput(new Date(now.getTime() + ONE_WEEK_MS));

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">Polls</h1>
      </div>

      {canManage && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">New poll</h2>
          <FormShell action={createPollAction.bind(null, workspaceId)} submitLabel="Create poll">
            <input
              name="question"
              placeholder="Should we paint the building this year?"
              className="block w-full rounded border p-2 text-sm"
            />
            <textarea
              name="description"
              rows={2}
              placeholder="Details (optional)"
              className="block w-full rounded border p-2 text-sm"
            />
            <label className="block text-sm">
              Options, one per line
              <textarea
                name="options"
                rows={3}
                defaultValue={'Yes\nNo'}
                className="mt-1 block w-full rounded border p-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              Closes at (Cairo time)
              <input
                name="closesAt"
                type="datetime-local"
                defaultValue={defaultClosesAt}
                className="mt-1 block w-full rounded border p-2 text-sm"
              />
            </label>
          </FormShell>
        </section>
      )}

      {polls.length === 0 ? (
        <p className="text-sm text-gray-500">No polls yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {polls.map((poll) => (
            <li key={poll.id} className="flex justify-between gap-4 p-3 text-sm">
              <Link href={`/workspaces/${workspaceId}/polls/${poll.id}`} className="underline">
                {poll.question}
              </Link>
              <span className="shrink-0 text-gray-500">
                {isPollOpen(poll, now) ? 'Open' : 'Closed'} · {poll._count.votes} votes
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
