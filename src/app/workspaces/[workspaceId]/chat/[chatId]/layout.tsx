import { requireVisibleChat } from '@/server/route-guards';

/** Return a real 404 before the loading screen starts streaming. */
export default async function ChatLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/chat/[chatId]'>) {
  const { workspaceId, chatId } = await params;
  await requireVisibleChat(workspaceId, chatId);
  return children;
}
