import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '@/server/db';
import { auth } from '@/server/auth/auth';
import { DEMO_READ_ONLY_MESSAGE } from '@/lib/demo';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';
import {
  ALL_DEMO_USER_IDS,
  AR,
  EN,
  databaseFingerprint,
  freshRequest,
  seedDemo,
  sessionCookieFor,
} from './fixtures';

const request = vi.hoisted(() => ({ current: { cookie: '', referer: null, ip: '' } as never }));
const claude = vi.hoisted(() => ({ calls: 0 }));

vi.mock('next/headers', async () => {
  const { headersOf, cookieStoreOf } = await import('./fake-request');
  return {
    headers: async () => headersOf(request.current),
    cookies: async () => cookieStoreOf(request.current),
  };
});
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: () => {},
}));
vi.mock('better-auth/next-js', async (original) => ({
  ...(await original<typeof import('better-auth/next-js')>()),
  nextCookies: () => ({ id: 'next-cookies' }),
}));
vi.mock('@/server/assistant/client', async (original) => ({
  ...(await original<typeof import('@/server/assistant/client')>()),
  getAnthropic: () => {
    claude.calls += 1;
    throw new Error('The demo must never call Claude');
  },
}));

const ROUTE_MODULES = import.meta.glob<Record<string, unknown>>('../../src/app/**/route.ts');
const WRITE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;

type Handler = (request: Request, context: { params: Promise<unknown> }) => Promise<Response>;

/** Fills every dynamic segment a route might have, in one demo workspace. */
function paramsFor(copy: typeof AR, userId: string) {
  return {
    workspaceId: copy.workspaceId,
    chatId: copy.id('chat-building'),
    messageId: copy.id('chat-building-message-1'),
    attachmentId: 'missing',
    userId,
    name: 'missing',
    all: ['update-user'],
  };
}

const PARAMS = paramsFor(AR, AR.admin);

/** Every account a visitor can sign in as, in both languages. */
const LOGINS = [
  ['Arabic admin', AR, AR.admin],
  ['Arabic resident', AR, AR.resident],
  ['English admin', EN, EN.admin],
  ['English resident', EN, EN.resident],
] as const;

function urlFor(path: string, params: ReturnType<typeof paramsFor> = PARAMS) {
  const PARAMS = params;
  const route = path
    .replace('../../src/app', '')
    .replace('/route.ts', '')
    .replace('[workspaceId]', PARAMS.workspaceId)
    .replace('[chatId]', PARAMS.chatId)
    .replace('[messageId]', PARAMS.messageId)
    .replace('[attachmentId]', PARAMS.attachmentId)
    .replace('[userId]', PARAMS.userId)
    .replace('[name]', PARAMS.name)
    .replace('[...all]', PARAMS.all.join('/'));
  return `http://localhost:3000${route}`;
}

async function demoCookie(userId = AR.admin) {
  const cookie = await sessionCookieFor(userId);
  request.current = { ...freshRequest(), cookie } as never;
  return cookie;
}

// Seeding the demo can take a while on the remote test database.
beforeAll(async () => {
  vi.stubEnv('DEMO_ENABLED', 'true');
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  vi.stubEnv('PUSHER_APP_ID', 'test-app');
  vi.stubEnv('PUSHER_SECRET', 'test-secret');
  vi.stubEnv('NEXT_PUBLIC_PUSHER_KEY', 'test-key');
  vi.stubEnv('NEXT_PUBLIC_PUSHER_CLUSTER', 'eu');
  await resetDatabase();
  await seedDemo();
}, 120_000);

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  request.current = freshRequest() as never;
  claude.calls = 0;
});

describe('route handlers', () => {
  it.each(LOGINS)(
    'refuse every write from the %s, except asking Sakai',
    async (_who, copy, userId) => {
      const cookie = await demoCookie(userId);
      const params = paramsFor(copy, userId);
      const before = await databaseFingerprint();
      const answers: Record<string, number> = {};

      for (const [path, load] of Object.entries(ROUTE_MODULES)) {
        const routeModule = await load();
        for (const method of WRITE_METHODS) {
          const handler = routeModule[method] as Handler | undefined;
          if (!handler || path.includes('/api/auth/') || path.includes('/assistant/')) {
            continue;
          }
          const response = await handler(
            new Request(urlFor(path, params), {
              method,
              headers: { cookie, 'content-type': 'application/json' },
              body: JSON.stringify({ type: 'blob.generate-client-token', payload: {} }),
            }),
            { params: Promise.resolve(params) },
          );
          answers[`${method} ${urlFor(path, params)}`] = response.status;
        }
      }

      expect(Object.keys(answers).length).toBeGreaterThanOrEqual(2);
      expect(Object.values(answers).every((status) => status === 403)).toBe(true);
      expect(await databaseFingerprint()).toEqual(before);
    },
    // The first run loads every route module.
    120_000,
  );

  it('answer a refused write with the demo message', async () => {
    const cookie = await demoCookie();
    const { POST } = await import('@/app/api/workspaces/[workspaceId]/chat/[chatId]/upload/route');

    const response = await POST(
      new Request('http://localhost:3000/upload', {
        method: 'POST',
        headers: { cookie, 'content-type': 'application/json' },
        body: '{}',
      }),
      { params: Promise.resolve(PARAMS) },
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: DEMO_READ_ONLY_MESSAGE });
  });

  it('let a demo visitor GET, without leaving "last seen" behind', async () => {
    await demoCookie();
    const before = await prisma.user.findUniqueOrThrow({ where: { id: AR.admin } });
    const { GET } = await import('@/app/api/workspaces/[workspaceId]/chat/activity/route');

    const response = await GET(new Request('http://localhost:3000/activity'), {
      params: Promise.resolve({ workspaceId: AR.workspaceId }),
    });

    expect(response.status).toBe(200);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: AR.admin } });
    expect(after.lastSeenAt).toEqual(before.lastSeenAt);
  });
});

describe('Sakai in the demo', () => {
  async function ask(workspaceId: string, question: string) {
    const { POST } = await import('@/app/api/workspaces/[workspaceId]/assistant/route');
    return POST(
      new Request('http://localhost:3000/assistant', {
        method: 'POST',
        body: JSON.stringify({ turns: [{ role: 'user', text: question }] }),
      }),
      { params: Promise.resolve({ workspaceId }) },
    );
  }

  it('answers from canned text without calling Claude, even with no API key', async () => {
    await demoCookie(AR.resident);

    const response = await ask(AR.workspaceId, 'كام رصيد وحدتي؟');
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain('كشف حساب');
    expect(body).toContain('"type":"done"');
    expect(claude.calls).toBe(0);
  });

  it('answers in the language of the demo workspace being asked', async () => {
    await demoCookie(EN.resident);
    const english = await (await ask(EN.workspaceId, 'كام رصيد وحدتي؟')).text();
    expect(english).toContain('statement');
    expect(english).not.toMatch(/[\u0600-\u06FF]/);

    await demoCookie(AR.admin);
    const arabic = await (await ask(AR.workspaceId, 'what do I owe?')).text();
    expect(arabic).toContain('كشف حساب');
    expect(claude.calls).toBe(0);
  });

  it('stays hidden for real people when there is no API key', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin('real-admin@test.com');
    request.current = { ...freshRequest(), cookie: await sessionCookieFor(admin.id) } as never;

    const response = await ask(workspace.id, 'hello');

    expect(response.status).toBe(404);
    expect(claude.calls).toBe(0);
  });
});

describe('the proxy, in front of the routes', () => {
  async function throughProxy(path: string, method: string, cookie: string) {
    const { proxy } = await import('@/proxy');
    return proxy(new NextRequest(`http://localhost:3000${path}`, { method, headers: { cookie } }));
  }
  const upload = `/api/workspaces/${AR.workspaceId}/chat/demo-chat-building/upload`;

  it('turns away a demo visitor’s write before it reaches the route, in either language', async () => {
    const response = await throughProxy(upload, 'POST', await demoCookie());
    expect(response.status).toBe(403);

    const englishUpload = `/api/workspaces/${EN.workspaceId}/chat/${EN.id('chat-building')}/upload`;
    const english = await throughProxy(englishUpload, 'POST', await demoCookie(EN.admin));
    expect(english.status).toBe(403);
  });

  it('lets reads, sign-out and Sakai through for a demo visitor', async () => {
    const cookie = await demoCookie();

    for (const [path, method] of [
      [upload, 'GET'],
      ['/api/auth/sign-out', 'POST'],
      [`/api/workspaces/${AR.workspaceId}/assistant`, 'POST'],
      [`/api/workspaces/${EN.workspaceId}/assistant`, 'POST'],
    ]) {
      const response = await throughProxy(path, method, cookie);
      expect(response.headers.get('x-middleware-next')).toBe('1');
    }
  });

  it('lets real people write', async () => {
    const { admin } = await createWorkspaceWithAdmin('proxy-admin@test.com');

    const response = await throughProxy(upload, 'POST', await sessionCookieFor(admin.id));

    expect(response.headers.get('x-middleware-next')).toBe('1');
  });
});

describe('Better Auth endpoints', () => {
  const headersFor = (cookie: string) => new Headers({ cookie });

  it.each([
    ['Arabic', AR.admin],
    ['English', EN.admin],
  ])(
    'refuse an %s demo session everything but looking itself up and signing out',
    async (_language, userId) => {
      const cookie = await demoCookie(userId);
      const headers = headersFor(cookie);

      await expect(auth.api.revokeOtherSessions({ headers })).rejects.toThrow(
        DEMO_READ_ONLY_MESSAGE,
      );
      await expect(auth.api.revokeSessions({ headers })).rejects.toThrow(DEMO_READ_ONLY_MESSAGE);
      await expect(auth.api.listSessions({ headers })).rejects.toThrow(DEMO_READ_ONLY_MESSAGE);
      await expect(auth.api.updateUser({ headers, body: { name: 'Hacked' } })).rejects.toThrow(
        DEMO_READ_ONLY_MESSAGE,
      );
      await expect(
        auth.api.changePassword({
          headers,
          body: { currentPassword: 'x'.repeat(10), newPassword: 'y'.repeat(10) },
        }),
      ).rejects.toThrow(DEMO_READ_ONLY_MESSAGE);
      expect(await auth.api.getSession({ headers })).not.toBeNull();
    },
  );

  it('sign-out ends only that visitor’s session', async () => {
    const mine = await demoCookie();
    const theirs = await sessionCookieFor(AR.admin);

    await auth.api.signOut({ headers: headersFor(mine) });

    expect(await auth.api.getSession({ headers: headersFor(mine) })).toBeNull();
    expect(await auth.api.getSession({ headers: headersFor(theirs) })).not.toBeNull();
  });

  it('refuse sign-up, codes and password resets on the demo subdomain', async () => {
    const email = 'admin@demo.example.com';

    await expect(
      auth.api.signUpEmail({ body: { name: 'Someone', email, password: 'password-123' } }),
    ).rejects.toThrow();
    await expect(
      auth.api.signUpEmail({
        body: { name: 'Someone', email: 'new@team.demo.example.com', password: 'password-123' },
      }),
    ).rejects.toThrow();
    await expect(
      auth.api.sendVerificationOTP({ body: { email, type: 'sign-in' } }),
    ).rejects.toThrow();
    await expect(auth.api.requestPasswordResetEmailOTP({ body: { email } })).rejects.toThrow();
    await expect(
      auth.api.signUpEmail({
        body: { name: 'Someone', email: 'admin@en.demo.example.com', password: 'password-123' },
      }),
    ).rejects.toThrow();
    await expect(
      auth.api.requestPasswordResetEmailOTP({ body: { email: 'resident@en.demo.example.com' } }),
    ).rejects.toThrow();
    expect(await prisma.account.count({ where: { userId: { in: ALL_DEMO_USER_IDS } } })).toBe(0);
    expect(
      await prisma.verification.count({ where: { identifier: { contains: 'demo.example.com' } } }),
    ).toBe(0);
  });

  it('never let a demo account gain a password or Google', async () => {
    const context = await auth.$context;

    for (const userId of [AR.admin, EN.resident]) {
      const created = await context.internalAdapter
        .linkAccount({ userId, providerId: 'google', accountId: `google-${userId}` })
        .catch(() => null);

      expect(created).toBeNull();
      expect(await prisma.account.count({ where: { userId } })).toBe(0);
    }
  });

  it('moving to the other language ends only that visitor’s own session', async () => {
    const mine = await sessionCookieFor(AR.admin);
    const theirs = await sessionCookieFor(AR.admin);

    const { response } = await auth.api.demoSignIn({
      body: { role: 'admin', locale: 'en' },
      headers: headersFor(mine),
      returnHeaders: true,
    });

    expect(response).toEqual({ userId: EN.admin });
    expect(await auth.api.getSession({ headers: headersFor(mine) })).toBeNull();
    expect((await auth.api.getSession({ headers: headersFor(theirs) }))?.user.id).toBe(AR.admin);
  });

  it('keep no IP address or browser on a demo session', async () => {
    const { headers } = await auth.api.demoSignIn({
      body: { role: 'admin', locale: 'ar' },
      headers: new Headers({ 'x-forwarded-for': '198.51.100.9', 'user-agent': 'Visitor/1.0' }),
      returnHeaders: true,
    });

    expect(headers.get('set-cookie')).toContain('session_token');
    const latest = await prisma.session.findFirstOrThrow({
      where: { userId: AR.admin },
      orderBy: { createdAt: 'desc' },
    });
    expect(latest).toMatchObject({ ipAddress: '', userAgent: '' });
    expect(latest.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(2 * 60 * 60_000);
  });
});

describe('invitations', () => {
  it('cannot invite a demo address into a real building', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin('inviter@test.com');
    const { createInvitation } = await import('@/server/services/invitation');

    await expect(
      createInvitation(workspace.id, admin.id, {
        email: 'resident@demo.example.com',
        role: 'RESIDENT',
      }),
    ).rejects.toThrow('reserved for the demo');
    await expect(
      createInvitation(workspace.id, admin.id, {
        email: 'admin@en.demo.example.com',
        role: 'ADMIN',
      }),
    ).rejects.toThrow('reserved for the demo');
    await addMember(workspace.id, 'neighbour@test.com');
  });
});
