import https from 'node:https';
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import webpush, { WebPushError } from 'web-push';
import { prisma } from '@/server/db';
import { deliverPush } from '@/server/push';
import { savePushSubscriptionAction } from '@/server/actions/chat-settings';
import { createUser, resetDatabase } from '../helpers';

const currentUser = vi.hoisted(() => ({ id: '' }));
vi.mock('@/server/auth/session', () => ({
  requireUser: async () => ({ id: currentUser.id }),
}));

const GOOD = 'https://fcm.googleapis.com/fcm/send/good';
const EVIL = 'https://attacker.example/collect';
// Real-looking keys: web-push encrypts the payload with them before it sends anything.
const KEYS = {
  p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  auth: 'tBHItJI5svbpez7KI4CCXg',
};

async function storeSubscription(userId: string, endpoint: string) {
  await prisma.pushSubscription.create({ data: { userId, endpoint, ...KEYS } });
}

beforeEach(async () => {
  await resetDatabase();
  currentUser.id = (await createUser('push@test.com')).id;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('savePushSubscriptionAction', () => {
  it('saves a browser push service endpoint', async () => {
    const result = await savePushSubscriptionAction({ endpoint: GOOD, keys: KEYS });
    expect(result).toEqual({ success: true });
    expect(await prisma.pushSubscription.count({ where: { endpoint: GOOD } })).toBe(1);
  });

  it.each([EVIL, 'http://fcm.googleapis.com/fcm/send/x', 'https://127.0.0.1/push'])(
    'refuses %s',
    async (endpoint) => {
      const result = await savePushSubscriptionAction({ endpoint, keys: KEYS });
      expect(result).toEqual({ error: 'This browser cannot show notifications.' });
      expect(await prisma.pushSubscription.count()).toBe(0);
    },
  );
});

describe('deliverPush', () => {
  it('sends to an allowed endpoint, with a timeout', async () => {
    const send = vi.fn().mockResolvedValue({ statusCode: 201 });
    expect(await deliverPush({ endpoint: GOOD, ...KEYS }, 'hi', send)).toBe('sent');
    expect(send).toHaveBeenCalledWith(
      { endpoint: GOOD, keys: KEYS },
      'hi',
      expect.objectContaining({ timeout: expect.any(Number) }),
    );
  });

  it('never sends to a stored endpoint that is not allowed, and deletes it', async () => {
    await storeSubscription(currentUser.id, EVIL);
    const send = vi.fn();
    expect(await deliverPush({ endpoint: EVIL, ...KEYS }, 'hi', send)).toBe('rejected');
    expect(send).not.toHaveBeenCalled();
    expect(await prisma.pushSubscription.count()).toBe(0);
  });

  it('drops an endpoint that answers with a redirect', async () => {
    await storeSubscription(currentUser.id, GOOD);
    const send = vi.fn().mockRejectedValue(new WebPushError('moved', 302, {}, '', GOOD));
    expect(await deliverPush({ endpoint: GOOD, ...KEYS }, 'hi', send)).toBe('forgotten');
    expect(await prisma.pushSubscription.count()).toBe(0);
  });

  it('keeps the endpoint on a server error, for the next message', async () => {
    await storeSubscription(currentUser.id, GOOD);
    const send = vi.fn().mockRejectedValue(new WebPushError('down', 503, {}, '', GOOD));
    await expect(deliverPush({ endpoint: GOOD, ...KEYS }, 'hi', send)).rejects.toThrow('down');
    expect(await prisma.pushSubscription.count()).toBe(1);
  });
});

describe('web-push itself', () => {
  it('makes one request and does not follow a redirect to another host', async () => {
    const request = vi.spyOn(https, 'request').mockImplementation(((
      _options: unknown,
      onResponse: (response: EventEmitter & { statusCode: number; headers: object }) => void,
    ) => {
      const outgoing = Object.assign(new EventEmitter(), { write: vi.fn(), end: vi.fn() });
      outgoing.end.mockImplementation(() => {
        const response = Object.assign(new EventEmitter(), {
          statusCode: 302,
          headers: { location: 'https://169.254.169.254/latest/meta-data' },
        });
        onResponse(response);
        response.emit('end');
      });
      return outgoing;
    }) as unknown as typeof https.request);

    webpush.setVapidDetails(
      'mailto:test@example.com',
      'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
      'UUxI4O8-FbRouAevSmBQ6o18hgE4nSG3qwvJTfKc-ls',
    );
    const sending = webpush.sendNotification({ endpoint: GOOD, keys: KEYS }, 'hi');

    await expect(sending).rejects.toMatchObject({ statusCode: 302 });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toMatchObject({ hostname: 'fcm.googleapis.com' });
  });
});
