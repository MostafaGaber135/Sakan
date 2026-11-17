import { requireExistingPoll } from '@/server/route-guards';

/** Return a real 404 before the loading screen starts streaming. */
export default async function PollLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/polls/[pollId]'>) {
  const { workspaceId, pollId } = await params;
  await requireExistingPoll(workspaceId, pollId);
  return children;
}
