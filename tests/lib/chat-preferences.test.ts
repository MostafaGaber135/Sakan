import { describe, expect, it } from 'vitest';
import { byPinThenActivity, isArchived, isMuted, muteUntil } from '@/lib/chat-preferences';
import { notificationContent } from '@/lib/chat-notifications';

const NOW = new Date(Date.UTC(2026, 10, 13, 10, 0));
const hours = (count: number) => new Date(NOW.getTime() + count * 60 * 60 * 1000);

describe('muting', () => {
  it('runs out after 8 hours or a week, and never for "always"', () => {
    expect(isMuted(muteUntil('8h', NOW), hours(7))).toBe(true);
    expect(isMuted(muteUntil('8h', NOW), hours(9))).toBe(false);
    expect(isMuted(muteUntil('1w', NOW), hours(24 * 6))).toBe(true);
    expect(isMuted(muteUntil('always', NOW), hours(24 * 365 * 50))).toBe(true);
    expect(isMuted(null, NOW)).toBe(false);
  });
});

describe('isArchived', () => {
  it('brings a chat back once a newer message arrives', () => {
    expect(isArchived(NOW, hours(-1))).toBe(true);
    expect(isArchived(NOW, hours(1))).toBe(false);
    expect(isArchived(NOW, null)).toBe(true);
    expect(isArchived(null, hours(-1))).toBe(false);
  });
});

describe('byPinThenActivity', () => {
  it('puts pinned chats first, latest pin on top, then by activity', () => {
    const chats = [
      { id: 'old', pinnedAt: null, activityAt: hours(-5) },
      { id: 'pinnedFirst', pinnedAt: hours(-3), activityAt: hours(-10) },
      { id: 'new', pinnedAt: null, activityAt: hours(-1) },
      { id: 'pinnedLater', pinnedAt: hours(-2), activityAt: hours(-9) },
    ];
    expect(chats.sort(byPinThenActivity).map((chat) => chat.id)).toEqual([
      'pinnedLater',
      'pinnedFirst',
      'new',
      'old',
    ]);
  });
});

describe('notificationContent', () => {
  const text = {
    building: 'Building chat',
    untitledGroup: 'Group',
    location: 'Location',
    media: { photo: 'Photo', video: 'Video', voice: 'Voice message', file: (name: string) => name },
    inChat: (author: string, said: string) => `${author}: ${said}`,
  };
  const base = { chatTitle: null, authorName: 'Sara', body: 'Hi', fileName: null };

  it('names the person in a direct chat and the chat elsewhere', () => {
    expect(notificationContent({ ...base, chatKind: 'DIRECT', kind: 'TEXT' }, text)).toEqual({
      title: 'Sara',
      body: 'Hi',
    });
    expect(
      notificationContent({ ...base, chatKind: 'GROUP', chatTitle: 'Roof', kind: 'TEXT' }, text),
    ).toEqual({ title: 'Roof', body: 'Sara: Hi' });
    expect(notificationContent({ ...base, chatKind: 'BUILDING', kind: 'TEXT' }, text).title).toBe(
      'Building chat',
    );
  });

  it('describes media and locations, and shortens long text', () => {
    expect(
      notificationContent({ ...base, chatKind: 'DIRECT', kind: 'IMAGE', body: '' }, text).body,
    ).toBe('Photo');
    expect(
      notificationContent({ ...base, chatKind: 'DIRECT', kind: 'LOCATION', body: '' }, text).body,
    ).toBe('Location');
    const long = notificationContent(
      { ...base, chatKind: 'DIRECT', kind: 'TEXT', body: 'x'.repeat(500) },
      text,
    ).body;
    expect(long.length).toBe(180);
    expect(long.endsWith('…')).toBe(true);
  });
});
