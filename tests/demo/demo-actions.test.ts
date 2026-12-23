import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { workUnitAsyncStorage } from 'next/dist/server/app-render/work-unit-async-storage.external';
import { prisma } from '@/server/db';
import { resetDatabase } from '../helpers';
import {
  databaseFingerprint,
  freshRequest,
  isDemoBlock,
  outcomeOf,
  redirectTarget,
  seedDemo,
  sessionCookieFor,
  AR,
  EN,
} from './fixtures';

const request = vi.hoisted(() => ({ current: { cookie: '', referer: null, ip: '' } as never }));
const sent = vi.hoisted(() => ({
  emails: 0,
  pushes: 0,
  typing: 0,
  after: [] as (() => unknown)[],
}));

vi.mock('next/headers', async () => {
  const { headersOf, cookieStoreOf } = await import('./fake-request');
  return {
    headers: async () => headersOf(request.current),
    cookies: async () => cookieStoreOf(request.current),
  };
});
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: (task: () => unknown) => sent.after.push(task),
}));
vi.mock('better-auth/next-js', () => ({ nextCookies: () => ({ id: 'next-cookies' }) }));
vi.mock('@/server/email', async (original) => {
  const actual = await original<typeof import('@/server/email')>();
  return {
    ...actual,
    sendEmail: async () => void (sent.emails += 1),
    sendEmails: async (messages: unknown[]) => {
      sent.emails += messages.length;
      return { sent: messages.length, failed: 0 };
    },
    sendEmailAfterResponse: () => void (sent.emails += 1),
  };
});
vi.mock('@/server/push', async (original) => ({
  ...(await original<typeof import('@/server/push')>()),
  pushNewMessage: async () => void (sent.pushes += 1),
}));
vi.mock('@/server/realtime', async (original) => ({
  ...(await original<typeof import('@/server/realtime')>()),
  announceTyping: async () => void (sent.typing += 1),
  announceChatChange: async () => {},
}));

/** Every module in src/server/actions, loaded the way Next.js would. */
const ACTION_MODULES = import.meta.glob<Record<string, unknown>>('../../src/server/actions/*.ts');

/** Sign-out, language and reads only: everything else must be refused. */
const ALLOWED = new Set([
  'auth.signOutAction',
  'locale.setLocaleAction',
  'chat.loadOlderMessagesAction',
  'chat.typingAction',
  'notification.openNotificationAction',
]);

type Action = (...args: unknown[]) => Promise<unknown>;

async function allActions() {
  const actions: { name: string; run: Action }[] = [];
  for (const [path, load] of Object.entries(ACTION_MODULES)) {
    const file = path.split('/').pop()!.replace('.ts', '');
    for (const [name, value] of Object.entries(await load())) {
      if (typeof value === 'function') {
        actions.push({ name: `${file}.${name}`, run: value as Action });
      }
    }
  }
  return actions;
}

/** Arguments shaped like the real ones; the guard runs before any of them is read. */
function argumentsFor(action: Action, copy: typeof AR) {
  const form = new FormData();
  form.set('email', 'someone@example.org');
  form.set('role', 'admin');
  const ids = [copy.workspaceId, copy.id('chat-building'), copy.id('chat-building-message-1'), 'x'];
  return Array.from({ length: Math.max(action.length, 1) }, (_, index) =>
    index === action.length - 1 && action.length > 1 ? form : ids[index],
  );
}

/** Runs as a server action does, in Next.js' "action" phase. */
function inActionPhase<T>(run: () => T) {
  const store = { type: 'request', phase: 'action' } as never;
  return workUnitAsyncStorage.run(store, run);
}

// Seeding the demo can take a while on the remote test database.
beforeAll(async () => {
  vi.stubEnv('DEMO_ENABLED', 'true');
  await resetDatabase();
  await seedDemo();
}, 120_000);

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  request.current = freshRequest() as never;
  sent.emails = 0;
  sent.pushes = 0;
  sent.typing = 0;
  sent.after.length = 0;
});

describe.each([
  ['Arabic admin', AR, AR.admin],
  ['Arabic resident', AR, AR.resident],
  ['English admin', EN, EN.admin],
  ['English resident', EN, EN.resident],
])('as the demo %s', (_who, copy, userId) => {
  it('every server action except the allowed ones is refused, and nothing changes', async () => {
    const cookie = await sessionCookieFor(userId);
    const before = await databaseFingerprint();
    const actions = await allActions();
    expect(actions.length).toBeGreaterThanOrEqual(80);

    const notRefused: string[] = [];
    for (const action of actions.filter(({ name }) => !ALLOWED.has(name))) {
      request.current = {
        ...freshRequest(),
        cookie,
        referer: `http://localhost:3000/workspaces/${copy.workspaceId}/finance?tab=1`,
      } as never;
      const { thrown } = await outcomeOf(() =>
        inActionPhase(() => action.run(...argumentsFor(action.run, copy))),
      );
      if (!isDemoBlock(thrown)) {
        notRefused.push(`${action.name}: ${String(thrown ?? 'returned normally')}`);
      }
    }
    for (const task of sent.after.splice(0)) {
      await task();
    }

    expect(notRefused).toEqual([]);
    expect(await databaseFingerprint()).toEqual(before);
    expect(sent).toMatchObject({ emails: 0, pushes: 0, typing: 0 });
  }, 120_000);
});

describe('the refusal', () => {
  it('returns the visitor to the page they were on, with the notice flag', async () => {
    request.current = {
      ...freshRequest(),
      cookie: await sessionCookieFor(AR.admin),
      referer: 'http://localhost:3000/workspaces/demo-workspace/polls?dialog=new',
    } as never;
    const { createPollAction } = await import('@/server/actions/poll');

    const { thrown } = await outcomeOf(() => createPollAction(AR.workspaceId, {}, new FormData()));

    expect(redirectTarget(thrown)).toBe('/workspaces/demo-workspace/polls?dialog=new&demo=blocked');
  });

  it('never sends the visitor to another site', async () => {
    request.current = {
      ...freshRequest(),
      cookie: await sessionCookieFor(AR.admin),
      referer: 'https://evil.example/phish',
    } as never;
    const { createPollAction } = await import('@/server/actions/poll');

    const { thrown } = await outcomeOf(() => createPollAction(AR.workspaceId, {}, new FormData()));

    expect(redirectTarget(thrown)).toBe('/?demo=blocked');
  });

  it('applies outside any known phase too, such as a form posted without JavaScript', async () => {
    // A no-JavaScript form post runs in the same "action" phase; with no phase at all the guard
    // still refuses, because only a page render may go ahead.
    request.current = { ...freshRequest(), cookie: await sessionCookieFor(AR.admin) } as never;
    const { voteAction } = await import('@/server/actions/poll');

    const { thrown } = await outcomeOf(() =>
      voteAction(AR.workspaceId, 'demo-poll-1', {}, new FormData()),
    );

    expect(isDemoBlock(thrown)).toBe(true);
  });

  it('lets a page render read as a demo visitor', async () => {
    request.current = { ...freshRequest(), cookie: await sessionCookieFor(AR.admin) } as never;
    const { getSession } = await import('@/server/auth/session');

    const session = await workUnitAsyncStorage.run(
      { type: 'request', phase: 'render' } as never,
      () => getSession(),
    );

    expect(session?.user.id).toBe(AR.admin);
  });

  it('treats a demo session as signed out once the demo is switched off', async () => {
    request.current = { ...freshRequest(), cookie: await sessionCookieFor(AR.admin) } as never;
    vi.stubEnv('DEMO_ENABLED', 'false');
    const { getSession } = await import('@/server/auth/session');

    const session = await workUnitAsyncStorage.run(
      { type: 'request', phase: 'render' } as never,
      () => getSession(),
    );

    vi.stubEnv('DEMO_ENABLED', 'true');
    expect(session).toBeNull();
  });
});

describe('the allowed actions', () => {
  beforeEach(async () => {
    request.current = { ...freshRequest(), cookie: await sessionCookieFor(AR.admin) } as never;
  });

  it('switching language works but leaves the shared account as it was', async () => {
    const { setLocaleAction } = await import('@/server/actions/locale');
    const before = await prisma.user.findUniqueOrThrow({ where: { id: AR.admin } });

    await outcomeOf(() => inActionPhase(() => setLocaleAction('en')));
    for (const task of sent.after.splice(0)) {
      await task();
    }

    const after = await prisma.user.findUniqueOrThrow({ where: { id: AR.admin } });
    expect(after.locale).toBe(before.locale);
  });

  it.each([
    ['admin', AR.admin, 'en', EN.admin, EN.workspaceId],
    ['resident', AR.resident, 'en', EN.resident, EN.workspaceId],
    ['admin', EN.admin, 'ar', AR.admin, AR.workspaceId],
    ['resident', EN.resident, 'ar', AR.resident, AR.workspaceId],
  ] as const)(
    'switching language moves the demo %s to the same role in the other workspace',
    async (_role, from, locale, to, workspaceId) => {
      const cookie = await sessionCookieFor(from);
      request.current = { ...freshRequest(), cookie } as never;
      const { setLocaleAction } = await import('@/server/actions/locale');
      const sessionsBefore = await prisma.session.count({ where: { userId: to } });

      const { thrown } = await outcomeOf(() => inActionPhase(() => setLocaleAction(locale)));

      expect(redirectTarget(thrown)).toBe(`/workspaces/${workspaceId}`);
      const token = decodeURIComponent(cookie.split('=')[1]).split('.')[0];
      expect(await prisma.session.count({ where: { token } })).toBe(0);
      expect(await prisma.session.count({ where: { userId: to } })).toBe(sessionsBefore + 1);
      const moved = await prisma.session.findFirstOrThrow({
        where: { userId: to },
        orderBy: { createdAt: 'desc' },
      });
      expect(moved).toMatchObject({ ipAddress: '', userAgent: '' });
    },
  );

  it('choosing the language the visitor is already in moves nobody', async () => {
    const cookie = await sessionCookieFor(EN.admin);
    request.current = { ...freshRequest(), cookie } as never;
    const { setLocaleAction } = await import('@/server/actions/locale');
    const before = await prisma.session.count();

    const { thrown } = await outcomeOf(() => inActionPhase(() => setLocaleAction('en')));

    expect(thrown).toBeUndefined();
    expect(await prisma.session.count()).toBe(before);
  });

  it('typing tells nobody', async () => {
    const { typingAction } = await import('@/server/actions/chat');

    await inActionPhase(() => typingAction(AR.workspaceId, 'demo-chat-building', 'socket'));

    expect(sent.typing).toBe(0);
  });

  it('scrolling back through a chat reads messages', async () => {
    const { loadOlderMessagesAction } = await import('@/server/actions/chat');
    const newest = await prisma.chatMessage.findFirstOrThrow({
      where: { conversationId: 'demo-chat-building' },
      orderBy: { createdAt: 'desc' },
    });

    const page = await inActionPhase(() =>
      loadOlderMessagesAction(AR.workspaceId, 'demo-chat-building', {
        id: newest.id,
        createdAt: newest.createdAt.toISOString(),
      }),
    );

    expect(page.messages.length).toBeGreaterThan(0);
  });

  it('opening a notification goes to it without marking it read', async () => {
    const { openNotificationAction } = await import('@/server/actions/notification');
    const unread = await prisma.notification.findFirstOrThrow({
      where: { userId: AR.admin, readAt: null },
    });

    const { thrown } = await outcomeOf(() =>
      inActionPhase(() => openNotificationAction(unread.id)),
    );

    expect(redirectTarget(thrown)).toContain('/maintenance/');
    const still = await prisma.notification.findUniqueOrThrow({ where: { id: unread.id } });
    expect(still.readAt).toBeNull();
  });

  it('cannot read a chat outside the demo building', async () => {
    const { loadOlderMessagesAction } = await import('@/server/actions/chat');

    const { thrown } = await outcomeOf(() =>
      inActionPhase(() =>
        loadOlderMessagesAction('another-workspace', 'demo-chat-building', {
          id: 'x',
          createdAt: new Date().toISOString(),
        }),
      ),
    );

    expect(String((thrown as { digest?: string })?.digest)).toContain('404');
  });
});
