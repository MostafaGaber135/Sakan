import { requireVisibleRequest } from '@/server/route-guards';

/** Answers 404 for a missing record before the loading screen starts the response. */
export default async function RequestLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/maintenance/[requestId]'>) {
  const { workspaceId, requestId } = await params;
  await requireVisibleRequest(workspaceId, requestId);
  return children;
}
