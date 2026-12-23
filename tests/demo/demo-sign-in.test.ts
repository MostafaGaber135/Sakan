import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { signInAsDemoAction } from '@/server/actions/demo';
import { resetDatabase } from '../helpers';
import { freshRequest, outcomeOf, redirectTarget, seedDemo, AR, EN } from './fixtures';

const request = vi.hoisted(() => ({ current: { cookie: '', referer: null, ip: '' } as never }));
const refresh = vi.hoisted(() => ({ fail: false }));

vi.mock('next/headers', async () => {
  const { headersOf, cookieStoreOf } = await import('./fake-request');
  return {
    headers: async () => headersOf(request.current),
    cookies: async () => cookieStoreOf(request.current),
  };
});
vi.mock('better-auth/next-js', () => ({ nextCookies: () => ({ id: 'next-cookies' }) }));
vi.mock('@/server/demo/refresh', async (original) => {
  const actual = await original<typeof import('@/server/demo/refresh')>();
  return {
    ...actual,
    refreshDemo: async (...args: Parameters<typeof actual.refreshDemo>) => {
      if (refresh.fail) {
        throw new Error('database went away');
      }
      return actual.refreshDemo(...args);
    },
  };
});

const VISITOR_IP = '203.0.113.7';

function form(role: string) {
  const data = new FormData();
  data.set('role', role);
  return data;
}

async function signIn(role: string) {
  const { thrown } = await outcomeOf(() => signInAsDemoAction(form(role)));
  return redirectTarget(thrown);
}

// Seeding the demo can take a while on the remote test database.
beforeAll(async () => {
  await resetDatabase();
  await seedDemo();
}, 120_000);

beforeEach(async () => {
  vi.stubEnv('DEMO_ENABLED', 'true');
  request.current = freshRequest() as never;
  refresh.fail = false;
  await prisma.rateLimitBucket.deleteMany();
  await prisma.session.deleteMany();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('signInAsDemoAction', () => {
  it('signs a visitor in to the shared admin account, with no address or browser kept', async () => {
    expect(await signIn('admin')).toBe(`/workspaces/${AR.workspaceId}`);

    const [session] = await prisma.session.findMany();
    expect(session).toMatchObject({ userId: AR.admin, ipAddress: '', userAgent: '' });
    const minutes = (session.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(115);
    expect(minutes).toBeLessThanOrEqual(120);
  });

  it('signs a visitor in as the resident', async () => {
    expect(await signIn('resident')).toBe(`/workspaces/${AR.workspaceId}`);
    expect(await prisma.session.findFirstOrThrow()).toMatchObject({ userId: AR.resident });
  });

  it('gives each visitor their own session, so one signing out leaves the others in', async () => {
    await signIn('admin');
    await signIn('admin');

    expect(await prisma.session.count({ where: { userId: AR.admin } })).toBe(2);
  });

  it('is unavailable when the demo is off', async () => {
    vi.stubEnv('DEMO_ENABLED', 'false');

    expect(await signIn('admin')).toBe('/sign-in?demo-error=unavailable');
    expect(await prisma.session.count()).toBe(0);
  });

  it('refuses any other account', async () => {
    expect(await signIn('treasurer')).toBe('/sign-in?demo-error=unavailable');
    expect(await prisma.session.count()).toBe(0);
  });

  it('is rate limited by a hash of the address, never the address itself', async () => {
    await signIn('admin');
    const [bucket] = await prisma.rateLimitBucket.findMany();
    expect(bucket.key).toMatch(/^demo-sign-in:ip-hash:[0-9a-f]{32}$/);
    expect(bucket.key).not.toContain(VISITOR_IP);

    await prisma.rateLimitBucket.update({ where: { key: bucket.key }, data: { count: 20 } });

    expect(await signIn('admin')).toBe('/sign-in?demo-error=busy');
    expect(await prisma.session.count()).toBe(1);
  });

  it('still lets the visitor in when the refresh fails, and logs no address', async () => {
    refresh.fail = true;
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await signIn('admin')).toBe(`/workspaces/${AR.workspaceId}`);

    expect(await prisma.session.count()).toBe(1);
    expect(logged).toHaveBeenCalled();
    expect(JSON.stringify(logged.mock.calls)).not.toContain(VISITOR_IP);
  });

  it('cannot be reached over HTTP: only the server action calls it', async () => {
    const { auth } = await import('@/server/auth/auth');

    const response = await auth.handler(
      new Request('http://localhost:3000/api/auth/demo/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ role: 'admin' }),
      }),
    );

    expect(response.status).toBe(404);
    expect(await prisma.session.count()).toBe(0);
  });
});

describe('the language the visitor is reading in', () => {
  it.each([
    ['admin', AR.admin],
    ['resident', AR.resident],
  ])('Arabic opens the Arabic workspace as the %s', async (role, userId) => {
    request.current = { ...freshRequest(), cookie: 'sakan-locale=ar' } as never;

    expect(await signIn(role)).toBe(`/workspaces/${AR.workspaceId}`);
    expect(await prisma.session.findFirstOrThrow()).toMatchObject({ userId });
  });

  it.each([
    ['admin', EN.admin],
    ['resident', EN.resident],
  ])('English opens the English workspace as the %s', async (role, userId) => {
    request.current = { ...freshRequest(), cookie: 'sakan-locale=en' } as never;

    expect(await signIn(role)).toBe(`/workspaces/${EN.workspaceId}`);
    expect(await prisma.session.findFirstOrThrow()).toMatchObject({ userId });
  });

  it('follows the browser when the visitor has not chosen a language', async () => {
    request.current = { ...freshRequest(), acceptLanguage: 'en-GB,en;q=0.9' } as never;
    expect(await signIn('admin')).toBe(`/workspaces/${EN.workspaceId}`);

    request.current = { ...freshRequest(), acceptLanguage: 'ar-EG,ar;q=0.9' } as never;
    expect(await signIn('admin')).toBe(`/workspaces/${AR.workspaceId}`);
  });
});
