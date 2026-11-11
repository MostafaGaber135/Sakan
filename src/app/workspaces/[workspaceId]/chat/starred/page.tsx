import Link from 'next/link';
import { ArrowLeft, Star } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { listStarredMessages } from '@/server/services/chat-messages';
import { getAvatarUrl } from '@/server/services/profile';
import { getDictionary, getLocale } from '@/server/i18n';
import { chatTitle } from '@/lib/chat';
import { formatCairoDayMonthTime } from '@/lib/format';
import { chatPath, workspacePath } from '@/lib/paths';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { messageElementId } from '@/lib/chat-thread';

export default async function StarredMessagesPage({
  params,
}: PageProps<'/workspaces/[workspaceId]/chat/starred'>) {
  const { workspaceId } = await params;
  const { user } = await requireMember(workspaceId);
  const [starred, dictionary, locale] = await Promise.all([
    listStarredMessages(workspaceId, user.id),
    getDictionary(),
    getLocale(),
  ]);
  const text = dictionary.chat;

  return (
    <>
      <header className="flex items-center gap-3 border-b border-border px-3 py-2.5">
        <Link
          href={workspacePath(workspaceId, 'chat')}
          aria-label={text.backToChats}
          className="grid size-9 place-items-center rounded-md text-text-2 hover:bg-surface-2 md:hidden"
        >
          <ArrowLeft size={18} strokeWidth={1.75} aria-hidden className="icon-flip" />
        </Link>
        <h2 className="font-semibold">{text.starredPage.title}</h2>
      </header>
      {starred.length === 0 ? (
        <div className="grid flex-1 place-items-center p-6">
          <EmptyState icon={Star} title={text.starredPage.title} body={text.starredPage.empty} />
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto">
          {starred.map((message) => {
            const { conversation } = message;
            const people = conversation.participants.map(({ user: person }) => ({
              userId: person.id,
              name: person.name,
            }));
            const title = chatTitle({ ...conversation, participants: people }, user.id, text);
            return (
              <li key={message.id} className="border-b border-border last:border-b-0">
                <Link
                  href={`${chatPath(workspaceId, conversation.id)}#${messageElementId(message.id)}`}
                  className="flex gap-3 px-4 py-3 text-text no-underline hover:bg-surface-2"
                >
                  <Avatar name={message.author.name} src={getAvatarUrl(message.author)} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-baseline gap-2 text-sm">
                      <span className="truncate font-medium">
                        {message.authorId === user.id ? text.you : message.author.name}
                      </span>
                      <span className="truncate text-text-3">· {title}</span>
                      <span className="ms-auto shrink-0 text-xs text-text-3 tabular-nums">
                        {formatCairoDayMonthTime(message.createdAt, locale)}
                      </span>
                    </span>
                    <span dir="auto" className="line-clamp-3 text-sm whitespace-pre-wrap">
                      {message.body}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
