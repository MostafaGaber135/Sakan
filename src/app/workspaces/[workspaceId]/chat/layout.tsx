import { requireMember } from '@/server/auth/permissions';
import { latestChatActivity, listChats } from '@/server/services/chat';
import { listMembers } from '@/server/services/member';
import { getAvatarUrl } from '@/server/services/profile';
import { getDictionary, getLocale } from '@/server/i18n';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { chatAvatar } from '@/server/chat-view';
import { chatTitle } from '@/lib/chat';
import { describeChatEvent, parseChatEvent } from '@/lib/chat-messages';
import { isMediaKind, mediaSummary } from '@/lib/chat-media';
import { formatCairoDate, formatCairoDayMonth, formatCairoTime } from '@/lib/format';
import { chatActivityPath, chatPath, chatStarredPath } from '@/lib/paths';
import type { Dictionary, Locale } from '@/lib/i18n';
import { MobileHeader } from '@/components/shell/mobile-header';
import { PageHeader } from '@/components/ui/page-header';
import { ChatList, type ChatListItem } from '@/components/chat/chat-list';
import { ChatShell } from '@/components/chat/chat-shell';
import { NewChatButtons } from '@/components/chat/new-chat-buttons';
import { ChatPoller } from '@/components/chat/chat-poller';
import { RealtimeProvider } from '@/components/chat/realtime';
import { realtimeConfig } from '@/server/realtime';
import { isDemoUserId } from '@/lib/demo';
import { pushPublicKey } from '@/server/push';
import { NotificationsToggle } from '@/components/chat/notifications-toggle';
import { ChatDirectory } from '@/components/chat/chat-directory';

const CHAT_POLL_MS = 3000;

type Chat = Awaited<ReturnType<typeof listChats>>[number];

function shortTime(date: Date, locale: Locale, now: Date) {
  const sameDay = formatCairoDate(date, locale) === formatCairoDate(now, locale);
  return sameDay ? formatCairoTime(date, locale) : formatCairoDayMonth(date, locale);
}

type LastMessage = NonNullable<Chat['lastMessage']>;

function systemPreview(chat: Chat, last: LastMessage, viewerId: string, text: Dictionary['chat']) {
  const event = parseChatEvent(last.event);
  if (!event) {
    return '';
  }
  const names = new Map(chat.participants.map((person) => [person.id, person.name]));
  names.set(last.author.id, last.author.name);
  return describeChatEvent(event, {
    actorId: last.author.id,
    viewerId,
    nameOf: (userId) => names.get(userId),
    text: text.events,
  });
}

function messagePreview(last: LastMessage, viewerId: string, text: Dictionary['chat']) {
  if (last.deletedAt) {
    return last.author.id === viewerId ? text.message.youDeleted : text.message.deleted;
  }
  if (last.kind === 'LOCATION') {
    return text.location.label;
  }
  if (!isMediaKind(last.kind)) {
    return last.body;
  }
  const label = mediaSummary(last.kind, last.media?.fileName ?? '', text.media);
  return last.body ? `${label} · ${last.body}` : label;
}

function previewOf(chat: Chat, viewerId: string, text: Dictionary['chat']) {
  const last = chat.lastMessage;
  if (!last) {
    return chat.kind === 'BUILDING' ? text.buildingHint : text.noMessagesYet;
  }
  if (last.kind === 'SYSTEM') {
    return systemPreview(chat, last, viewerId, text);
  }
  const body = messagePreview(last, viewerId, text);
  if (last.author.id === viewerId) {
    return last.deletedAt ? body : text.lastFromYou(body);
  }
  return chat.kind === 'DIRECT' ? body : `${last.author.name}: ${body}`;
}

function toListItem(
  chat: Chat,
  context: { workspaceId: string; viewerId: string; text: Dictionary['chat']; locale: Locale },
): ChatListItem {
  const { workspaceId, viewerId, text, locale } = context;
  const people = chat.participants.map((person) => ({ userId: person.id, name: person.name }));
  const title = chatTitle({ ...chat, participants: people }, viewerId, text);
  const other = chat.participants.find((person) => person.id !== viewerId);
  return {
    id: chat.id,
    href: chatPath(workspaceId, chat.id),
    title,
    preview: previewOf(chat, viewerId, text),
    time: chat.lastMessage ? shortTime(chat.lastMessage.createdAt, locale, new Date()) : null,
    unread: chat.unread,
    muted: chat.muted,
    pinned: chat.pinnedAt !== null,
    archived: chat.archived,
    avatar: chatAvatar(workspaceId, chat, title, other),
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
  const items = chats.map((chat) => toListItem(chat, context));
  const directory = items.map(({ id, title, avatar }) => ({ id, title, avatar }));
  const others = members
    .filter((member) => member.user.id !== user.id)
    .map((member) => ({
      id: member.user.id,
      name: member.user.name,
      avatarUrl: getAvatarUrl(member.user),
    }));

  return (
    <RealtimeProvider
      // Demo accounts are shared, so visitors would see each other typing: they poll instead.
      config={isDemoUserId(user.id) ? null : realtimeConfig()}
      userId={user.id}
      workspaceId={workspaceId}
    >
      <ChatPoller
        activityUrl={chatActivityPath(workspaceId)}
        latest={latest?.toISOString() ?? null}
        intervalMs={CHAT_POLL_MS}
        userId={user.id}
      />
      <MobileHeader title={text.title} />
      <div className="mb-4 hidden md:block">
        <PageHeader title={text.title} description={text.description} />
      </div>
      <ChatShell
        list={
          <>
            <div className="flex items-center gap-2 border-b border-border p-3">
              <NewChatButtons workspaceId={workspaceId} members={others} />
              <span className="ms-auto flex shrink-0 items-center gap-1">
                <NotificationsToggle publicKey={pushPublicKey()} />
                <Link
                  href={chatStarredPath(workspaceId)}
                  aria-label={text.starredPage.open}
                  title={text.starredPage.open}
                  className="grid size-8 place-items-center rounded-md text-text-2 hover:bg-surface-2 hover:text-text"
                >
                  <Star size={20} strokeWidth={2} aria-hidden />
                </Link>
              </span>
            </div>
            <div className="flex-1 overflow-y-auto">
              <ChatList items={items} />
            </div>
          </>
        }
      >
        <ChatDirectory chats={directory}>{children}</ChatDirectory>
      </ChatShell>
    </RealtimeProvider>
  );
}
