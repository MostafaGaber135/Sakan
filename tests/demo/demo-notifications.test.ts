import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import webpush from 'web-push';
import { prisma } from '@/server/db';
import { demoEmail } from '@/lib/demo';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';
import { seedDemo, AR, EN } from './fixtures';

const resend = vi.hoisted(() => ({ sent: [] as { to: string | string[] }[] }));

// The real email module, with only the network call replaced, so its demo filter is what is tested.
vi.mock('resend', () => ({
  Resend: class {
    emails = {
      send: async (payload: { to: string | string[] }) => {
        resend.sent.push(payload);
        return { data: { id: 'sent' }, error: null };
      },
    };
  },
}));

// Real-looking keys: web-push encrypts the payload with them before it sends anything.
const KEYS = {
  p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
  auth: 'tBHItJI5svbpez7KI4CCXg',
};
const pushed = vi.spyOn(webpush, 'sendNotification');

const recipients = () => resend.sent.flatMap((payload) => [payload.to].flat());
const isDemoAddress = (address: string) => /[@.]demo\.example\.com$/.test(address);

// Seeding the demo can take a while on the remote test database.
beforeAll(async () => {
  const vapid = webpush.generateVAPIDKeys();
  vi.stubEnv('RESEND_API_KEY', 're_test');
  vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', vapid.publicKey);
  vi.stubEnv('VAPID_PRIVATE_KEY', vapid.privateKey);
  vi.stubEnv('VAPID_SUBJECT', 'mailto:push@test.com');
  vi.resetModules();
  await resetDatabase();
  await seedDemo();
}, 120_000);

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  resend.sent.length = 0;
  pushed.mockReset();
  pushed.mockResolvedValue({ statusCode: 201, body: '', headers: {} });
});

describe('email', () => {
  it('is never sent to a demo address, alone or in a batch', async () => {
    const { sendEmail, sendEmails } = await import('@/server/email');
    const message = { subject: 'Hello', html: '<p>Hi</p>', text: 'Hi' };

    await sendEmail({ ...message, to: demoEmail('ar', 'admin') });
    await sendEmail({ ...message, to: 'someone@TEAM.demo.example.com' });
    const batch = await sendEmails([
      { ...message, to: demoEmail('ar', 'resident') },
      { ...message, to: demoEmail('en', 'admin') },
      { ...message, to: 'real@test.com' },
    ]);

    expect(recipients()).toEqual(['real@test.com']);
    expect(batch).toEqual({ sent: 1, failed: 0 });
  });

  it('is not sent for a demo announcement', async () => {
    const { emailAnnouncement } = await import('@/server/announcement-emails');

    for (const copy of [AR, EN]) {
      const result = await emailAnnouncement(
        { id: copy.workspaceId, name: 'Demo' },
        { id: copy.admin, name: 'Admin' },
        { title: 'Water cut', body: 'Tomorrow' },
      );
      expect(result).toEqual({ sent: 0, failed: 0 });
    }
    expect(resend.sent).toHaveLength(0);
  });
});

describe('cron jobs', () => {
  it('payment reminders skip both demo buildings, though their units owe money', async () => {
    const { runPaymentReminders } = await import('@/server/jobs/payment-reminders');
    const demoWorkspaces = { in: [AR.workspaceId, EN.workspaceId] };
    for (const copy of [AR, EN]) {
      const owing = await prisma.ledgerEntry.count({ where: { workspaceId: copy.workspaceId } });
      expect(owing).toBeGreaterThan(0);
    }

    await runPaymentReminders(new Date());

    expect(recipients().filter(isDemoAddress)).toEqual([]);
    expect(
      await prisma.paymentReminder.count({ where: { unit: { workspaceId: demoWorkspaces } } }),
    ).toBe(0);
  });

  it('monthly charges leave the demo ledger to the refresh, and still charge real buildings', async () => {
    const { runMonthlyCharges } = await import('@/server/jobs/monthly-charges');
    const { workspace } = await createWorkspaceWithAdmin('charges@test.com');
    await prisma.feePlan.create({
      data: { workspaceId: workspace.id, method: 'FIXED', amountPiasters: 50_000 },
    });
    const demoLedger = { where: { workspaceId: { in: [AR.workspaceId, EN.workspaceId] } } };
    const before = await prisma.ledgerEntry.count(demoLedger);

    const { results } = await runMonthlyCharges(new Date('2031-01-05T08:00:00Z'));

    expect(results.map((result) => result.workspaceId)).toEqual([workspace.id]);
    expect(await prisma.ledgerEntry.count(demoLedger)).toBe(before);
  });
});

describe('push notifications', () => {
  async function subscribe(userId: string, name: string) {
    await prisma.pushSubscription.create({
      data: { userId, endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, ...KEYS },
    });
  }

  it.each([
    ['Arabic', AR],
    ['English', EN],
  ])(
    'never fire for a message in the %s demo, even if a demo account had a subscription',
    async (_language, copy) => {
      const { pushNewMessage } = await import('@/server/push');
      await subscribe(copy.resident, `demo-resident-${copy.locale}`);
      const message = await prisma.chatMessage.create({
        data: { conversationId: copy.id('chat-building'), authorId: copy.admin, body: 'Hello' },
      });

      await pushNewMessage(message.id);

      expect(pushed).not.toHaveBeenCalled();
    },
  );

  it('still fire for a real building', async () => {
    const { pushNewMessage } = await import('@/server/push');
    const { startDirectChat } = await import('@/server/services/chat');
    const { workspace, admin } = await createWorkspaceWithAdmin('push-admin@test.com');
    const { user: neighbour } = await addMember(workspace.id, 'push-neighbour@test.com');
    await subscribe(neighbour.id, 'neighbour');
    const chat = await startDirectChat(workspace.id, admin.id, neighbour.id);
    const message = await prisma.chatMessage.create({
      data: { conversationId: chat.id, authorId: admin.id, body: 'Hi' },
    });

    await pushNewMessage(message.id);

    expect(pushed).toHaveBeenCalledTimes(1);
  });
});
