import { requireVisibleRequest } from '@/server/route-guards';

/** Return a real 404 before the loading screen starts streaming. */
export default async function RequestLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/maintenance/[requestId]'>) {
  const { workspaceId, requestId } = await params;
  await requireVisibleRequest(workspaceId, requestId);
  return children;
}
