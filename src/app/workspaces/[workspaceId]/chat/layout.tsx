import { requireMember } from '@/server/auth/permissions';
import { latestChatActivity, listChats } from '@/server/services/chat';
import { listMembers } from '@/server/services/member';
import { getAvatarUrl } from '@/server/services/profile';
import { getDictionary, getLocale } from '@/server/i18n';
import { chatTitle } from '@/lib/chat';
import { formatCairoDate, formatCairoDayMonth, formatCairoTime } from '@/lib/format';
import { chatActivityPath, chatPath } from '@/lib/paths';
import type { Dictionary, Locale } from '@/lib/i18n';
import { MobileHeader } from '@/components/shell/mobile-header';
import { PageHeader } from '@/components/ui/page-header';
import { ChatList, type ChatListItem } from '@/components/chat/chat-list';
import { ChatShell } from '@/components/chat/chat-shell';
import { NewChatButtons } from '@/components/chat/new-chat-buttons';
import { ChatPoller } from '@/components/chat/chat-poller';
import type { ChatAvatarLook } from '@/components/chat/chat-avatar';

/** How often an open chat page checks for new messages. */
const CHAT_POLL_MS = 3000;

type Chat = Awaited<ReturnType<typeof listChats>>[number];

function shortTime(date: Date, locale: Locale, now: Date) {
  const sameDay = formatCairoDate(date, locale) === formatCairoDate(now, locale);
  return sameDay ? formatCairoTime(date, locale) : formatCairoDayMonth(date, locale);
}

function avatarOf(chat: Chat, viewerId: string, title: string): ChatAvatarLook {
  if (chat.kind !== 'DIRECT') {
    return { kind: chat.kind === 'GROUP' ? 'group' : 'building', name: title, src: null };
  }
  const other = chat.participants.find((person) => person.id !== viewerId);
  return { kind: 'person', name: title, src: other ? getAvatarUrl(other) : null };
}

function previewOf(chat: Chat, viewerId: string, text: Dictionary['chat']) {
  const last = chat.lastMessage;
  if (!last) {
    return chat.kind === 'BUILDING' ? text.buildingHint : text.noMessagesYet;
  }
  if (last.author.id === viewerId) {
    return text.lastFromYou(last.body);
  }
  return chat.kind === 'DIRECT' ? last.body : `${last.author.name}: ${last.body}`;
}

function toListItem(
  chat: Chat,
  context: { workspaceId: string; viewerId: string; text: Dictionary['chat']; locale: Locale },
): ChatListItem {
  const { workspaceId, viewerId, text, locale } = context;
  const people = chat.participants.map((person) => ({ userId: person.id, name: person.name }));
  const title = chatTitle({ ...chat, participants: people }, viewerId, text);
  return {
    id: chat.id,
    href: chatPath(workspaceId, chat.id),
    title,
    preview: previewOf(chat, viewerId, text),
    time: chat.lastMessage ? shortTime(chat.lastMessage.createdAt, locale, new Date()) : null,
    unread: chat.unread,
    avatar: avatarOf(chat, viewerId, title),
  };
}

export default async function ChatLayout({
  params,
  children,
}: LayoutProps<'/workspaces/[workspaceId]/chat'>) {
  const { workspaceId } = await params;
  const { user } = await requireMember(workspaceId);
  const [latest, chats, members, dictionary, locale] = await Promise.all([
    latestChatActivity(workspaceId, user.id),
    listChats(workspaceId, user.id),
    listMembers(workspaceId),
    getDictionary(),
    getLocale(),
  ]);
  const text = dictionary.chat;
  const context = { workspaceId, viewerId: user.id, text, locale };
  const others = members
    .filter((member) => member.user.id !== user.id)
    .map((member) => ({
      id: member.user.id,
      name: member.user.name,
      avatarUrl: getAvatarUrl(member.user),
    }));

  return (
    <>
      <ChatPoller
        activityUrl={chatActivityPath(workspaceId)}
        latest={latest?.toISOString() ?? null}
        intervalMs={CHAT_POLL_MS}
      />
      <MobileHeader title={text.title} />
      <div className="mb-4 hidden md:block">
        <PageHeader title={text.title} description={text.description} />
      </div>
      <ChatShell
        list={
          <>
            <div className="border-b border-border p-3">
              <NewChatButtons workspaceId={workspaceId} members={others} />
            </div>
            <div className="flex-1 overflow-y-auto">
              <ChatList items={chats.map((chat) => toListItem(chat, context))} />
            </div>
          </>
        }
      >
        {children}
      </ChatShell>
    </>
  );
}
