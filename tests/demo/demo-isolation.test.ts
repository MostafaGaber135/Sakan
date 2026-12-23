import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { workUnitAsyncStorage } from 'next/dist/server/app-render/work-unit-async-storage.external';
import { isHTTPAccessFallbackError } from 'next/dist/client/components/http-access-fallback/http-access-fallback';
import { prisma } from '@/server/db';
import { DEMO_ADMIN_ID, DEMO_RESIDENT_ID, DEMO_WORKSPACE_ID } from '@/lib/demo';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';
import { freshRequest, outcomeOf, seedDemo, sessionCookieFor } from './fixtures';

const request = vi.hoisted(() => ({ current: { cookie: '', referer: null, ip: '' } as never }));

vi.mock('next/headers', async () => {
  const { headersOf, cookieStoreOf } = await import('./fake-request');
  return {
    headers: async () => headersOf(request.current),
    cookies: async () => cookieStoreOf(request.current),
  };
});
vi.mock('better-auth/next-js', () => ({ nextCookies: () => ({ id: 'next-cookies' }) }));

type Handler = (request: Request, context: { params: Promise<unknown> }) => Promise<Response>;

let real: {
  workspaceId: string;
  adminId: string;
  chatId: string;
  messageId: string;
  attachmentId: string;
};

// Seeding the demo can take a while on the remote test database.
beforeAll(async () => {
  vi.stubEnv('DEMO_ENABLED', 'true');
  await resetDatabase();
  await seedDemo();

  const { workspace, admin } = await createWorkspaceWithAdmin('real-admin@test.com');
  const { user: neighbour } = await addMember(workspace.id, 'real-neighbour@test.com');
  await prisma.user.update({ where: { id: admin.id }, data: { image: 'avatars/real-admin.png' } });
  const chat = await prisma.conversation.create({
    data: {
      workspaceId: workspace.id,
      kind: 'DIRECT',
      participants: { create: [{ userId: admin.id }, { userId: neighbour.id }] },
    },
  });
  const message = await prisma.chatMessage.create({
    data: { conversationId: chat.id, authorId: admin.id, kind: 'IMAGE', body: '' },
  });
  const attachment = await prisma.attachment.create({
    data: {
      workspaceId: workspace.id,
      pathname: 'attachments/real-receipt.pdf',
      contentType: 'application/pdf',
      sizeBytes: 100,
      uploadedById: admin.id,
    },
  });
  real = {
    workspaceId: workspace.id,
    adminId: admin.id,
    chatId: chat.id,
    messageId: message.id,
    attachmentId: attachment.id,
  };
}, 120_000);

beforeEach(async () => {
  request.current = { ...freshRequest(), cookie: await sessionCookieFor(DEMO_ADMIN_ID) } as never;
});

async function get(load: () => Promise<{ GET: unknown }>, params: Record<string, string>) {
  const GET = (await load()).GET as Handler;
  const { cookie } = request.current as { cookie: string };
  return GET(new Request('http://localhost:3000/x', { headers: { cookie } }), {
    params: Promise.resolve(params),
  });
}

describe('a demo visitor and another building', () => {
  it('cannot download its balances or activity', async () => {
    const balances = await get(
      () => import('@/app/workspaces/[workspaceId]/finance/balances.csv/route'),
      { workspaceId: real.workspaceId },
    );
    const activity = await get(
      () => import('@/app/workspaces/[workspaceId]/audit/activity.csv/route'),
      { workspaceId: real.workspaceId },
    );

    expect(balances.status).toBe(404);
    expect(activity.status).toBe(404);
  });

  it('can download the demo building’s own balances', async () => {
    const balances = await get(
      () => import('@/app/workspaces/[workspaceId]/finance/balances.csv/route'),
      { workspaceId: DEMO_WORKSPACE_ID },
    );

    expect(balances.status).toBe(200);
  });

  it('cannot open its attachments, even through the demo building’s address', async () => {
    const load = () => import('@/app/workspaces/[workspaceId]/attachments/[attachmentId]/route');

    for (const workspaceId of [real.workspaceId, DEMO_WORKSPACE_ID]) {
      const response = await get(load, { workspaceId, attachmentId: real.attachmentId });
      expect(response.status).toBe(404);
    }
  });

  it('cannot open its chat photos or media', async () => {
    const media = () =>
      import('@/app/api/workspaces/[workspaceId]/chat/[chatId]/media/[messageId]/route');
    const photo = () => import('@/app/api/workspaces/[workspaceId]/chat/[chatId]/photo/route');

    for (const workspaceId of [real.workspaceId, DEMO_WORKSPACE_ID]) {
      const params = { workspaceId, chatId: real.chatId, messageId: real.messageId };
      expect((await get(media, params)).status).toBe(404);
      expect((await get(photo, params)).status).toBe(404);
    }
  });

  it('cannot see its chat activity', async () => {
    const response = await get(
      () => import('@/app/api/workspaces/[workspaceId]/chat/activity/route'),
      { workspaceId: real.workspaceId },
    );

    // Its chats changed, but the visitor is in none of them, so there is nothing to report.
    expect(await response.json()).toEqual({ latest: null });
  });

  it('cannot see its people’s photos', async () => {
    const { getViewableAvatar } = await import('@/server/services/profile');
    const response = await get(() => import('@/app/api/users/[userId]/avatar/route'), {
      userId: real.adminId,
    });

    expect(response.status).toBe(404);
    expect(await getViewableAvatar(DEMO_ADMIN_ID, real.adminId)).toBeNull();
  });

  it('cannot open any of its pages', async () => {
    const { requireMember } = await import('@/server/auth/permissions');

    for (const userId of [DEMO_ADMIN_ID, DEMO_RESIDENT_ID]) {
      request.current = { ...freshRequest(), cookie: await sessionCookieFor(userId) } as never;
      const { thrown } = await outcomeOf(() =>
        workUnitAsyncStorage.run({ type: 'request', phase: 'render' } as never, () =>
          requireMember(real.workspaceId),
        ),
      );
      expect(isHTTPAccessFallbackError(thrown)).toBe(true);
    }
  });

  it('only ever belongs to the demo building', async () => {
    const memberships = await prisma.member.findMany({
      where: { userId: { startsWith: 'demo-user-' } },
      select: { workspaceId: true },
    });

    expect(new Set(memberships.map((member) => member.workspaceId))).toEqual(
      new Set([DEMO_WORKSPACE_ID]),
    );
  });
});
