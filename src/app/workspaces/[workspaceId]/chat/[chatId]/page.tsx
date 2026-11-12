import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { findChatForMember, markChatRead, type ChatForMember } from '@/server/services/chat';
import { listMessages } from '@/server/services/chat-messages';
import { listMembers } from '@/server/services/member';
import { getAvatarUrl } from '@/server/services/profile';
import { getDictionary, getLocale } from '@/server/i18n';
import { chatAvatar, toThread } from '@/server/chat-view';
import { chatTitle } from '@/lib/chat';
import { workspacePath } from '@/lib/paths';
import type { Dictionary } from '@/lib/i18n';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { ChatConversation } from '@/components/chat/chat-conversation';
import { GroupInfoDialog } from '@/components/chat/group-info-dialog';
import type { GroupMember } from '@/components/chat/group-members';

type WorkspaceMembers = Awaited<ReturnType<typeof listMembers>>;

function headerOf(
  workspaceId: string,
  chat: ChatForMember,
  viewerId: string,
  text: Dictionary['chat'],
) {
  const people = chat.participants.map(({ user }) => ({ userId: user.id, name: user.name }));
  const title = chatTitle({ ...chat, participants: people }, viewerId, text);
  const other = chat.participants.find(({ user }) => user.id !== viewerId)?.user;
  const subtitle =
    chat.kind === 'GROUP'
      ? text.memberCount(chat.participants.length)
      : chat.kind === 'BUILDING'
        ? text.buildingHint
        : null;
  return { title, subtitle, avatar: chatAvatar(workspaceId, chat, title, other) };
}

function groupMembersOf(chat: ChatForMember, viewerId: string): GroupMember[] {
  return chat.participants.map(({ user, role }) => ({
    id: user.id,
    name: user.name,
    avatarUrl: getAvatarUrl(user),
    admin: role === 'ADMIN',
    you: user.id === viewerId,
  }));
}

function addableMembers(chat: ChatForMember, members: WorkspaceMembers) {
  const inGroup = new Set(chat.participants.map(({ userId }) => userId));
  return members
    .filter((member) => !inGroup.has(member.user.id))
    .map((member) => ({
      id: member.user.id,
      name: member.user.name,
      avatarUrl: getAvatarUrl(member.user),
    }));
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
  const isGroup = chat.kind === 'GROUP';

  const [page, dictionary, locale, members] = await Promise.all([
    listMessages(chat.id, user.id),
    getDictionary(),
    getLocale(),
    isGroup ? listMembers(workspaceId) : Promise.resolve([]),
    markChatRead(chat.id, user.id),
  ]);
  const text = dictionary.chat;
  const header = headerOf(workspaceId, chat, user.id, text);
  const messages = await toThread(page.messages, {
    workspaceId,
    chatId: chat.id,
    viewerId: user.id,
    locale,
    text,
  });

  const heading = (
    <>
      <ChatAvatar look={header.avatar} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold">{header.title}</span>
        {header.subtitle && <span className="truncate text-xs text-text-3">{header.subtitle}</span>}
      </span>
    </>
  );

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
        <h2 className="flex min-w-0 flex-1 items-center gap-3">
          {isGroup ? (
            <GroupInfoDialog
              workspaceId={workspaceId}
              chatId={chat.id}
              info={{
                title: header.title,
                description: chat.description,
                photoUrl: header.avatar.src,
              }}
              members={groupMembersOf(chat, user.id)}
              addable={addableMembers(chat, members)}
              viewerIsAdmin={chat.participants.some(
                ({ userId, role }) => userId === user.id && role === 'ADMIN',
              )}
            >
              {heading}
            </GroupInfoDialog>
          ) : (
            heading
          )}
        </h2>
      </header>
      <ChatConversation
        workspaceId={workspaceId}
        chatId={chat.id}
        page={{ messages, hasOlder: page.hasOlder }}
        showAuthors={chat.kind !== 'DIRECT'}
      />
    </>
  );
}
