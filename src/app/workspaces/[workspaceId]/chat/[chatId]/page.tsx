import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { findChatForMember, listMessages, markChatRead } from '@/server/services/chat';
import { getAvatarUrl } from '@/server/services/profile';
import { getDictionary, getLocale } from '@/server/i18n';
import { chatTitle, startsNewBlock } from '@/lib/chat';
import { formatCairoDayMonthTime } from '@/lib/format';
import { workspacePath } from '@/lib/paths';
import type { Dictionary, Locale } from '@/lib/i18n';
import { ChatAvatar, type ChatAvatarLook } from '@/components/chat/chat-avatar';
import { LeaveGroupButton } from '@/components/chat/leave-group-button';
import { ChatConversation } from '@/components/chat/chat-conversation';
import type { ThreadMessage } from '@/components/chat/message-thread';

type Chat = NonNullable<Awaited<ReturnType<typeof findChatForMember>>>;
type Messages = Awaited<ReturnType<typeof listMessages>>;

function toThread(messages: Messages, viewerId: string, locale: Locale): ThreadMessage[] {
  return messages.map((message, index) => ({
    id: message.id,
    mine: message.authorId === viewerId,
    authorName: message.author.name,
    avatarUrl: getAvatarUrl(message.author),
    body: message.body,
    time: formatCairoDayMonthTime(message.createdAt, locale),
    startsBlock: startsNewBlock(messages[index - 1], message),
  }));
}

function headerOf(chat: Chat, viewerId: string, text: Dictionary['chat']) {
  const people = chat.participants.map(({ user }) => ({ userId: user.id, name: user.name }));
  const title = chatTitle({ ...chat, participants: people }, viewerId, text);
  if (chat.kind === 'DIRECT') {
    const other = chat.participants.find(({ user }) => user.id !== viewerId)?.user;
    const avatar: ChatAvatarLook = {
      kind: 'person',
      name: title,
      src: other ? getAvatarUrl(other) : null,
    };
    return { title, subtitle: null, avatar };
  }
  const isGroup = chat.kind === 'GROUP';
  return {
    title,
    subtitle: isGroup ? text.memberCount(chat.participants.length) : text.buildingHint,
    avatar: { kind: isGroup ? 'group' : 'building', name: title, src: null } as ChatAvatarLook,
  };
}

export default async function ChatPage({
  params,
}: PageProps<'/workspaces/[workspaceId]/chat/[chatId]'>) {
  const { workspaceId, chatId } = await params;
  const { user } = await requireMember(workspaceId);
  const chat = await findChatForMember(workspaceId, chatId, user.id);
  if (!chat) {
    notFound();
  }

  const [messages, dictionary, locale] = await Promise.all([
    listMessages(chat.id),
    getDictionary(),
    getLocale(),
    markChatRead(chat.id, user.id),
  ]);
  const text = dictionary.chat;
  const header = headerOf(chat, user.id, text);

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
        <ChatAvatar look={header.avatar} />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="truncate font-semibold">{header.title}</h2>
          {header.subtitle && <p className="truncate text-xs text-text-3">{header.subtitle}</p>}
        </div>
        {chat.kind === 'GROUP' && <LeaveGroupButton workspaceId={workspaceId} chatId={chat.id} />}
      </header>
      <ChatConversation
        workspaceId={workspaceId}
        chatId={chat.id}
        messages={toThread(messages, user.id, locale)}
        showAuthors={chat.kind !== 'DIRECT'}
      />
    </>
  );
}
