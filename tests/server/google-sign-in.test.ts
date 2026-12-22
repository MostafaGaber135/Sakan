import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { resetDatabase } from '../helpers';

// Google is configured for this file only; every call to Google below is faked.
vi.hoisted(() => {
  process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
  process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
});

const pendingAfter: (() => Promise<unknown> | unknown)[] = [];
vi.mock('next/server', () => ({ after: (task: () => unknown) => pendingAfter.push(task) }));
vi.mock('better-auth/next-js', () => ({ nextCookies: () => ({ id: 'next-cookies' }) }));
vi.mock('@/server/email', () => ({ sendEmailAfterResponse: () => {} }));
vi.mock('@/server/email-language', async () => {
  const { emailLanguage } = await import('@/lib/emails');
  return {
    requesterEmailLanguage: async () => emailLanguage('en'),
    currentEmailLanguage: async () => emailLanguage('en'),
  };
});
const stored = vi.hoisted(() => ({ files: [] as string[] }));
vi.mock('@/server/storage', () => ({
  storeFile: async (pathname: string) => {
    stored.files.push(pathname);
    return pathname;
  },
  deleteFile: async () => {},
  readFile: async () => null,
}));

const { auth } = await import('@/server/auth/auth');
const { acceptInvitation, createInvitation } = await import('@/server/services/invitation');
const { createFirstWorkspace, createWorkspace, getMembership } =
  await import('@/server/services/workspace');
const { appUrl } = await import('@/lib/app-url');

const PASSWORD = 'Strong-pass-1';
const PHOTO_URL = 'https://lh3.googleusercontent.com/a/photo=s96-c';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(64).fill(1)]);

type Claims = {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
};

function base64url(value: object) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** The token endpoint is reached over TLS with our secret, so its ID token is read, not re-checked. */
function fakeIdToken(claims: Claims) {
  const now = Math.floor(Date.now() / 1000);
  return `${base64url({ alg: 'RS256', typ: 'JWT' })}.${base64url({
    iss: 'https://accounts.google.com',
    aud: process.env.GOOGLE_CLIENT_ID,
    iat: now,
    exp: now + 3600,
    ...claims,
  })}.signature`;
}

let photoResponse: () => Response = () =>
  new Response(PNG, { headers: { 'Content-Type': 'image/png' } });
const tokenRequests: URLSearchParams[] = [];

function fakeGoogle(claims: Claims) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      tokenRequests.push(new URLSearchParams(String(init?.body ?? '')));
      return Response.json({
        access_token: 'google-access-token',
        refresh_token: 'google-refresh-token',
        id_token: fakeIdToken(claims),
        expires_in: 3599,
        token_type: 'Bearer',
        scope: 'openid email profile',
      });
    }
    if (url.startsWith('https://lh3.googleusercontent.com/')) {
      return photoResponse();
    }
    throw new Error(`Unexpected request to ${url}`);
  });
}

function cookieHeader(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}

/** Clicks "Continue with Google", then comes back from Google with `query`. */
async function returnFromGoogle(query: Record<string, string>, next = '/') {
  const started = await auth.api.signInSocial({
    body: {
      provider: 'google',
      callbackURL: next,
      errorCallbackURL: '/sign-in',
      disableRedirect: true,
    },
    headers: new Headers(),
    asResponse: true,
  });
  const { url } = (await started.json()) as { url: string };
  const google = new URL(url);
  const state = google.searchParams.get('state')!;
  const callback = new URL(`${appUrl()}/api/auth/callback/google`);
  for (const [key, value] of Object.entries({ state, ...query })) {
    callback.searchParams.set(key, value);
  }
  const response = await auth.handler(
    new Request(callback, { headers: { cookie: cookieHeader(started) } }),
  );
  return { google, response, location: response.headers.get('location') ?? '' };
}

async function signInWithGoogle(claims: Claims, next = '/') {
  fakeGoogle(claims);
  const result = await returnFromGoogle({ code: 'google-code' }, next);
  while (pendingAfter.length > 0) {
    await pendingAfter.shift()!();
  }
  return result;
}

async function signedSessionCookie(token: string) {
  const context = await auth.$context;
  const signature = createHmac('sha256', context.secret).update(token).digest('base64');
  return `${context.authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`;
}

async function sessionWorks(cookie: string) {
  return (await auth.api.getSession({ headers: new Headers({ cookie }) })) !== null;
}

async function passwordWorks(email: string) {
  try {
    await auth.api.signInEmail({ body: { email, password: PASSWORD } });
    return true;
  } catch {
    return false;
  }
}

/** An email-and-password account, as the sign-up form makes it. */
async function passwordAccount(email: string, { verified }: { verified: boolean }) {
  await auth.api.signUpEmail({ body: { name: 'Typed Name', email, password: PASSWORD } });
  return prisma.user.update({ where: { email }, data: { emailVerified: verified } });
}

const claimsFor = (email: string, overrides: Partial<Claims> = {}): Claims => ({
  sub: `google-${email}`,
  email,
  email_verified: true,
  name: 'Google Name',
  picture: PHOTO_URL,
  ...overrides,
});

beforeEach(async () => {
  await resetDatabase();
  pendingAfter.length = 0;
  stored.files.length = 0;
  tokenRequests.length = 0;
  photoResponse = () => new Response(PNG, { headers: { 'Content-Type': 'image/png' } });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('starting Google sign-in', () => {
  it('asks Google for openid, email and profile only', async () => {
    fakeGoogle(claimsFor('scope@test.com'));
    const { google } = await returnFromGoogle({ code: 'google-code' });
    expect(google.origin).toBe('https://accounts.google.com');
    expect(google.searchParams.get('scope')?.split(' ').sort()).toEqual([
      'email',
      'openid',
      'profile',
    ]);
    expect(google.searchParams.get('redirect_uri')).toBe(`${appUrl()}/api/auth/callback/google`);
    expect(google.searchParams.get('access_type')).not.toBe('offline');
  });
});

describe('a new user', () => {
  it('gets a verified account with the Google name and photo, and no stored tokens', async () => {
    const { location, response } = await signInWithGoogle(claimsFor('new@test.com'));

    expect(location).toBe('/');
    expect(cookieHeader(response)).toContain('session_token');
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: 'new@test.com' },
      include: { accounts: true },
    });
    expect(user).toMatchObject({ name: 'Google Name', emailVerified: true, image: null });
    expect(user.avatarPathname).toMatch(new RegExp(`^avatars/${user.id}/.+\\.png$`));
    expect(user.accounts).toHaveLength(1);
    expect(user.accounts[0]).toMatchObject({
      providerId: 'google',
      accountId: 'google-new@test.com',
      accessToken: null,
      refreshToken: null,
      idToken: null,
    });
    expect(await prisma.workspace.count()).toBe(0);
  });

  it('is refused when Google has not verified the email', async () => {
    const { location } = await signInWithGoogle(
      claimsFor('unconfirmed@test.com', { email_verified: false }),
    );

    expect(new URL(location, appUrl()).searchParams.get('error')).toBe('google_email_not_verified');
    expect(await prisma.user.count()).toBe(0);
  });

  it('comes back with access_denied when they cancel on Google', async () => {
    fakeGoogle(claimsFor('cancel@test.com'));
    const { location } = await returnFromGoogle({ error: 'access_denied' });

    const back = new URL(location, appUrl());
    expect(back.pathname).toBe('/sign-in');
    expect(back.searchParams.get('error')).toBe('access_denied');
    expect(await prisma.user.count()).toBe(0);
  });
});

describe('an existing user with the same email', () => {
  it('is signed in and linked, with no second account and the password still working', async () => {
    const existing = await passwordAccount('known@test.com', { verified: true });

    const { location } = await signInWithGoogle(claimsFor('known@test.com'), '/profile');

    expect(location).toBe('/profile');
    expect(await prisma.user.count()).toBe(1);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: existing.id },
      include: { accounts: { orderBy: { providerId: 'asc' } } },
    });
    expect(user.name).toBe('Typed Name');
    expect(user.accounts.map((account) => account.providerId)).toEqual(['credential', 'google']);
    expect(await passwordWorks('known@test.com')).toBe(true);
  });

  it('keeps an uploaded photo', async () => {
    const existing = await passwordAccount('photo@test.com', { verified: true });
    await prisma.user.update({
      where: { id: existing.id },
      data: { avatarPathname: 'avatars/mine.webp' },
    });

    await signInWithGoogle(claimsFor('photo@test.com'));

    const user = await prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
    expect(user.avatarPathname).toBe('avatars/mine.webp');
    expect(stored.files).toEqual([]);
  });
});

describe('an existing account whose email was never verified', () => {
  it('loses the old password, sessions and codes, then belongs to the Google owner', async () => {
    const squatter = await passwordAccount('victim@test.com', { verified: false });
    const context = await auth.$context;
    const oldSession = await context.internalAdapter.createSession(squatter.id);
    const oldCookie = await signedSessionCookie(oldSession.token);
    await prisma.verification.createMany({
      data: [
        {
          identifier: 'email-verification-otp-victim@test.com',
          value: 'x',
          expiresAt: new Date(Date.now() + 60_000),
        },
        {
          identifier: 'forget-password-otp-victim@test.com',
          value: 'x',
          expiresAt: new Date(Date.now() + 60_000),
        },
        {
          identifier: 'email-verification-otp-other@test.com',
          value: 'x',
          expiresAt: new Date(Date.now() + 60_000),
        },
      ],
    });
    expect(await sessionWorks(oldCookie)).toBe(true);

    const { location, response } = await signInWithGoogle(claimsFor('victim@test.com'));

    expect(location).toBe('/');
    expect(await sessionWorks(oldCookie)).toBe(false);
    expect(await passwordWorks('victim@test.com')).toBe(false);
    expect(await sessionWorks(cookieHeader(response))).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: squatter.id },
      include: { accounts: true, sessions: true },
    });
    expect(user).toMatchObject({ name: 'Google Name', emailVerified: true });
    expect(user.accounts.map((account) => account.providerId)).toEqual(['google']);
    expect(user.sessions).toHaveLength(1);
    expect(user.sessions[0].token).not.toBe(oldSession.token);
    const codes = await prisma.verification.findMany({ select: { identifier: true } });
    expect(codes.map((code) => code.identifier)).toEqual(['email-verification-otp-other@test.com']);
  });
});

describe('a person with a pending invitation', () => {
  it('returns to the invitation and joins with exactly the invited role and workspace', async () => {
    const admin = await prisma.user.create({ data: { name: 'Admin', email: 'admin@test.com' } });
    const invited = await createWorkspace(admin.id, { name: 'Nile Towers' });
    const other = await createWorkspace(admin.id, { name: 'Other Building' });
    const invitation = await createInvitation(invited.id, admin.id, {
      email: 'Guest@Test.com',
      role: 'TREASURER',
    });
    const workspacesBefore = await prisma.workspace.count();

    const { location } = await signInWithGoogle(
      claimsFor('guest@test.com'),
      `/invitations/${invitation.token}`,
    );
    expect(location).toBe(`/invitations/${invitation.token}`);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'guest@test.com' } });
    expect(await acceptInvitation(invitation.token, user)).toBe(invited.id);

    const memberships = await prisma.member.findMany({ where: { userId: user.id } });
    expect(memberships).toEqual([
      expect.objectContaining({ workspaceId: invited.id, role: 'TREASURER' }),
    ]);
    expect(await getMembership(other.id, user.id)).toBeNull();
    expect(await prisma.workspace.count()).toBe(workspacesBefore);
  });
});

describe('the Google photo', () => {
  it.each([
    ['a server error', () => new Response('nope', { status: 500 })],
    [
      'a file that only claims to be an image',
      () => new Response('<html>not an image</html>', { headers: { 'Content-Type': 'image/png' } }),
    ],
    [
      'a network failure',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
  ])('never blocks sign-in: %s leaves initials', async (_, failing) => {
    photoResponse = failing;
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { location } = await signInWithGoogle(claimsFor('nophoto@test.com'));

    expect(location).toBe('/');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'nophoto@test.com' } });
    expect(user.avatarPathname).toBeNull();
    expect(stored.files).toEqual([]);
  });
});

describe('onboarding', () => {
  it('creates one workspace, with the person as admin, however often it is submitted', async () => {
    const user = await prisma.user.create({ data: { name: 'Owner', email: 'owner@test.com' } });

    const results = await Promise.all([
      createFirstWorkspace(user.id, 'Palm Compound'),
      createFirstWorkspace(user.id, 'Palm Compound'),
      createFirstWorkspace(user.id, 'Palm Compound'),
    ]);

    expect(new Set(results.map((result) => result.workspaceId)).size).toBe(1);
    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(await prisma.workspace.count()).toBe(1);
    expect(await prisma.member.findMany({ where: { userId: user.id } })).toEqual([
      expect.objectContaining({ workspaceId: results[0].workspaceId, role: 'ADMIN' }),
    ]);
    expect(await prisma.building.count({ where: { workspaceId: results[0].workspaceId } })).toBe(1);
  });

  it('does not give a new person access to anyone else’s workspace', async () => {
    const admin = await prisma.user.create({ data: { name: 'Admin', email: 'admin2@test.com' } });
    const theirs = await createWorkspace(admin.id, { name: 'Someone Else' });
    await signInWithGoogle(claimsFor('stranger@test.com'));
    const stranger = await prisma.user.findUniqueOrThrow({ where: { email: 'stranger@test.com' } });

    const { workspaceId } = await createFirstWorkspace(stranger.id, 'My Building');

    expect(workspaceId).not.toBe(theirs.id);
    expect(await getMembership(theirs.id, stranger.id)).toBeNull();
  });
});
