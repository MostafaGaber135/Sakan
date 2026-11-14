import { describe, expect, it } from 'vitest';
import { chatTitle, directChatKey, startsNewBlock } from '@/lib/chat';

const TEXT = { building: 'Building chat', untitledGroup: 'Group', formerMember: 'Former member' };

describe('directChatKey', () => {
  it('is the same whoever starts the chat', () => {
    expect(directChatKey('b-user', 'a-user')).toBe(directChatKey('a-user', 'b-user'));
    expect(directChatKey('b-user', 'a-user')).toBe('a-user:b-user');
  });
});

describe('chatTitle', () => {
  const participants = [
    { userId: 'me', name: 'Mostafa' },
    { userId: 'you', name: 'Sara' },
  ];

  it('names a direct chat after the other person', () => {
    expect(chatTitle({ kind: 'DIRECT', title: null, participants }, 'me', TEXT)).toBe('Sara');
    expect(chatTitle({ kind: 'DIRECT', title: null, participants }, 'you', TEXT)).toBe('Mostafa');
  });

  it('falls back when the other person left', () => {
    const alone = [participants[0]];
    expect(chatTitle({ kind: 'DIRECT', title: null, participants: alone }, 'me', TEXT)).toBe(
      'Former member',
    );
  });

  it('uses the group title, or a generic one when blank', () => {
    expect(chatTitle({ kind: 'GROUP', title: 'Roof', participants }, 'me', TEXT)).toBe('Roof');
    expect(chatTitle({ kind: 'GROUP', title: '  ', participants }, 'me', TEXT)).toBe('Group');
  });

  it('calls the workspace chat the building chat', () => {
    expect(chatTitle({ kind: 'BUILDING', title: null, participants: [] }, 'me', TEXT)).toBe(
      'Building chat',
    );
  });
});

describe('startsNewBlock', () => {
  const at = (minutes: number) => new Date(Date.UTC(2026, 10, 11, 10, minutes));

  it('groups close messages from the same person', () => {
    expect(startsNewBlock(undefined, { authorId: 'a', createdAt: at(0) })).toBe(true);
    expect(
      startsNewBlock({ authorId: 'a', createdAt: at(0) }, { authorId: 'a', createdAt: at(3) }),
    ).toBe(false);
  });

  it('starts a new block for another person or after a pause', () => {
    expect(
      startsNewBlock({ authorId: 'a', createdAt: at(0) }, { authorId: 'b', createdAt: at(1) }),
    ).toBe(true);
    expect(
      startsNewBlock({ authorId: 'a', createdAt: at(0) }, { authorId: 'a', createdAt: at(9) }),
    ).toBe(true);
  });
});
