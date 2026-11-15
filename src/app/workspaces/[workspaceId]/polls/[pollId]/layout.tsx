import { requireExistingPoll } from '@/server/route-guards';

/** Answers 404 for a missing record before the loading screen starts the response. */
export default async function PollLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/polls/[pollId]'>) {
  const { workspaceId, pollId } = await params;
  await requireExistingPoll(workspaceId, pollId);
  return children;
}
