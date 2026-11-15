import { requireVisibleChat } from '@/server/route-guards';

/** Answers 404 for a missing record before the loading screen starts the response. */
export default async function ChatLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/chat/[chatId]'>) {
  const { workspaceId, chatId } = await params;
  await requireVisibleChat(workspaceId, chatId);
  return children;
}
