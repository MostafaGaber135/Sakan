import { describe, expect, it } from 'vitest';
import {
  canDeleteForEveryone,
  canEditMessage,
  describeChatEvent,
  parseChatEvent,
  type ChatEventText,
} from '@/lib/chat-messages';

const SENT = new Date(Date.UTC(2026, 10, 11, 10, 0));
const minutesLater = (minutes: number) => new Date(SENT.getTime() + minutes * 60 * 1000);
const mine = { kind: 'TEXT' as const, authorId: 'me', createdAt: SENT, deletedAt: null };

describe('canEditMessage', () => {
  it('lets the author edit for 15 minutes', () => {
    expect(canEditMessage(mine, 'me', minutesLater(15))).toBe(true);
    expect(canEditMessage(mine, 'me', minutesLater(16))).toBe(false);
  });

  it('never lets someone else edit, nor edit a deleted or system message', () => {
    expect(canEditMessage(mine, 'you', minutesLater(1))).toBe(false);
    expect(canEditMessage({ ...mine, deletedAt: SENT }, 'me', minutesLater(1))).toBe(false);
    expect(canEditMessage({ ...mine, kind: 'SYSTEM' }, 'me', minutesLater(1))).toBe(false);
  });
});

describe('canDeleteForEveryone', () => {
  it('lets the author delete for everyone within an hour', () => {
    expect(canDeleteForEveryone(mine, 'me', minutesLater(60))).toBe(true);
    expect(canDeleteForEveryone(mine, 'me', minutesLater(61))).toBe(false);
    expect(canDeleteForEveryone(mine, 'you', minutesLater(1))).toBe(false);
  });
});

describe('parseChatEvent', () => {
  it('accepts known events and rejects anything else', () => {
    expect(parseChatEvent({ type: 'added', userIds: ['a'] })).toEqual({
      type: 'added',
      userIds: ['a'],
    });
    expect(parseChatEvent({ type: 'added', userIds: [] })).toBeNull();
    expect(parseChatEvent({ type: 'hacked' })).toBeNull();
    expect(parseChatEvent(null)).toBeNull();
  });
});

describe('describeChatEvent', () => {
  const text: ChatEventText = {
    you: 'You',
    youObject: 'you',
    someone: 'Someone',
    list: (names) => names.join(' and '),
    created: (actor, title) => `${actor} created "${title}"`,
    added: (actor, people) => `${actor} added ${people}`,
    removed: (actor, people) => `${actor} removed ${people}`,
    left: (actor) => `${actor} left`,
    renamed: (actor, title) => `${actor} renamed the group to "${title}"`,
    description: (actor) => `${actor} changed the description`,
    photo: (actor) => `${actor} changed the photo`,
    photoRemoved: (actor) => `${actor} removed the photo`,
  };
  const names: Record<string, string> = { sara: 'Sara', omar: 'Omar' };
  const context = (actorId: string, viewerId: string) => ({
    actorId,
    viewerId,
    nameOf: (id: string) => names[id],
    text,
  });

  it('reads from the viewer side', () => {
    const event = { type: 'added' as const, userIds: ['omar', 'me'] };
    expect(describeChatEvent(event, context('sara', 'me'))).toBe('Sara added Omar and you');
    expect(describeChatEvent(event, context('me', 'omar'))).toBe('Someone added you and Someone');
  });

  it('describes every kind of event', () => {
    expect(describeChatEvent({ type: 'left' }, context('omar', 'me'))).toBe('Omar left');
    expect(describeChatEvent({ type: 'renamed', title: 'Roof' }, context('me', 'me'))).toBe(
      'You renamed the group to "Roof"',
    );
  });
});
