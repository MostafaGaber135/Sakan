import { describe, expect, it } from 'vitest';
import { lastSeenLabel, readBy, receiptStatus, type ReceiptPerson } from '@/lib/chat-receipts';
import { chatChannel, parseChannel, presenceChannel, userChannel } from '@/lib/realtime-channels';

const SENT = new Date(Date.UTC(2026, 10, 12, 10, 0));
const at = (minutes: number) => new Date(SENT.getTime() + minutes * 60 * 1000).toISOString();

function person(id: string, lastReadAt: string | null, lastSeenAt: string | null): ReceiptPerson {
  return { id, name: id, avatarUrl: null, lastReadAt, lastSeenAt };
}

describe('receiptStatus', () => {
  it('is read only when everyone else opened the chat after it was sent', () => {
    expect(receiptStatus(SENT, [person('sara', at(1), at(1))])).toBe('read');
    expect(receiptStatus(SENT, [person('sara', at(1), at(1)), person('omar', at(-5), at(2))])).toBe(
      'delivered',
    );
  });

  it('is delivered once everyone had the app open since, sent before that', () => {
    expect(receiptStatus(SENT, [person('sara', null, at(3))])).toBe('delivered');
    expect(receiptStatus(SENT, [person('sara', at(-10), at(-1))])).toBe('sent');
    expect(receiptStatus(SENT, [])).toBe('sent');
  });
});

describe('readBy', () => {
  it('splits a group into read, delivered and waiting', () => {
    const result = readBy(SENT, [
      person('sara', at(1), at(1)),
      person('omar', null, at(2)),
      person('hoda', null, null),
    ]);
    expect(result.read.map((p) => p.id)).toEqual(['sara']);
    expect(result.delivered.map((p) => p.id)).toEqual(['omar']);
    expect(result.waiting.map((p) => p.id)).toEqual(['hoda']);
  });
});

describe('lastSeenLabel', () => {
  const text = {
    today: (time: string) => `today at ${time}`,
    yesterday: (time: string) => `yesterday at ${time}`,
    onDay: (day: string) => `on ${day}`,
  };
  const now = new Date(Date.UTC(2026, 10, 12, 18, 0));

  it('says today, yesterday, or the day', () => {
    expect(
      lastSeenLabel(new Date(Date.UTC(2026, 10, 12, 9, 5)).toISOString(), now, 'en', text),
    ).toMatch(/^today at /);
    expect(
      lastSeenLabel(new Date(Date.UTC(2026, 10, 11, 9, 5)).toISOString(), now, 'en', text),
    ).toMatch(/^yesterday at /);
    expect(
      lastSeenLabel(new Date(Date.UTC(2026, 10, 2, 9, 5)).toISOString(), now, 'en', text),
    ).toMatch(/^on /);
  });
});

describe('parseChannel', () => {
  it('reads the channels the app uses and nothing else', () => {
    expect(parseChannel(userChannel('cmwcpl2yg000wfgmzovrhhtbt'))).toEqual({
      type: 'user',
      id: 'cmwcpl2yg000wfgmzovrhhtbt',
    });
    expect(parseChannel(chatChannel('cmwcpl2yg000wfgmzovrhhtbt'))?.type).toBe('chat');
    expect(parseChannel(presenceChannel('cmwcpl2yg000wfgmzovrhhtbt'))?.type).toBe('presence');
    // Sign-in issues mixed-case user ids, unlike the lowercase ids of the app's own records.
    expect(parseChannel(userChannel('NYlKzyVTrGvG0Nmw7wqDQ8fScIbWzcL2'))).toEqual({
      type: 'user',
      id: 'NYlKzyVTrGvG0Nmw7wqDQ8fScIbWzcL2',
    });
    expect(parseChannel('private-user-../admin')).toBeNull();
    expect(parseChannel('private-other-cmwcpl2yg000wfgmzovrhhtbt')).toBeNull();
  });
});
