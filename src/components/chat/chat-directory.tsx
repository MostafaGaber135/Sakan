'use client';

import { createContext, use, type ReactNode } from 'react';
import type { ChatAvatarLook } from './chat-avatar';

export type DirectoryChat = { id: string; title: string; avatar: ChatAvatarLook };

const DirectoryContext = createContext<DirectoryChat[]>([]);

/** The viewer's chats, for pickers inside a conversation such as "Forward". */
export function ChatDirectory({
  chats,
  children,
}: {
  chats: DirectoryChat[];
  children: ReactNode;
}) {
  return <DirectoryContext value={chats}>{children}</DirectoryContext>;
}

export function useChatDirectory() {
  return use(DirectoryContext);
}
