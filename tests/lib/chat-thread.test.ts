import { describe, expect, it } from 'vitest';
import { myReaction, summarizeChatReactions, threadPermissions } from '@/lib/chat-thread';

describe('summarizeChatReactions', () => {
  it('groups by emoji in first-used order and marks the viewer', () => {
    const summary = summarizeChatReactions(
      [
        { emoji: '😂', userId: 'a', userName: 'Sara' },
        { emoji: '👍', userId: 'me', userName: 'Mostafa' },
        { emoji: '😂', userId: 'b', userName: 'Omar' },
      ],
      'me',
    );

    expect(summary).toEqual([
      { emoji: '😂', count: 2, mine: false, names: ['Sara', 'Omar'] },
      { emoji: '👍', count: 1, mine: true, names: ['Mostafa'] },
    ]);
    expect(myReaction(summary)).toBe('👍');
    expect(myReaction([])).toBeNull();
  });
});

describe('threadPermissions', () => {
  const sentAt = new Date(Date.UTC(2026, 10, 12, 10, 0));
  const message = {
    id: 'm1',
    kind: 'TEXT' as const,
    mine: true,
    authorId: 'me',
    authorName: 'Me',
    avatarUrl: null,
    body: 'Hi',
    createdAt: sentAt.toISOString(),
    time: '',
    startsBlock: true,
    edited: false,
    deleted: false,
    forwarded: false,
    starred: false,
    replyTo: null,
    media: null,
    location: null,
    reactions: [],
    systemText: null,
  };
  const minutes = (count: number) => new Date(sentAt.getTime() + count * 60 * 1000);

  it('follows the edit and delete windows for your own messages', () => {
    expect(threadPermissions(message, minutes(10))).toMatchObject({
      canEdit: true,
      canDeleteForEveryone: true,
      canReact: true,
    });
    expect(threadPermissions(message, minutes(30))).toMatchObject({
      canEdit: false,
      canDeleteForEveryone: true,
    });
    expect(threadPermissions(message, minutes(90)).canDeleteForEveryone).toBe(false);
  });

  it('allows nothing but reading on deleted, sending or other people messages', () => {
    expect(threadPermissions({ ...message, mine: false }, minutes(1))).toMatchObject({
      canEdit: false,
      canDeleteForEveryone: false,
      canReact: true,
    });
    expect(threadPermissions({ ...message, deleted: true }, minutes(1))).toMatchObject({
      canReact: false,
      canEdit: false,
    });
    expect(threadPermissions({ ...message, sending: true }, minutes(1)).canReply).toBe(false);
  });
});
