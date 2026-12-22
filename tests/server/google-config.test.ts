import { afterEach, describe, expect, it, vi } from 'vitest';
import { googleCredentials, googleSignInEnabled, withoutOAuthTokens } from '@/server/auth/google';
import { downloadGooglePhoto, isGooglePhotoUrl } from '@/server/auth/google-photo';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('googleSignInEnabled', () => {
  it.each([
    ['both keys missing', '', ''],
    ['the secret missing', 'id.apps.googleusercontent.com', ''],
    ['the client id missing', '', 'secret'],
    ['blank keys', '   ', '   '],
  ])('hides the button with %s', (_, id, secret) => {
    vi.stubEnv('GOOGLE_CLIENT_ID', id);
    vi.stubEnv('GOOGLE_CLIENT_SECRET', secret);
    expect(googleSignInEnabled()).toBe(false);
    expect(googleCredentials()).toBeNull();
  });

  it('turns on with both keys', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id.apps.googleusercontent.com');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    expect(googleCredentials()).toEqual({
      clientId: 'id.apps.googleusercontent.com',
      clientSecret: 'secret',
    });
  });
});

describe('withoutOAuthTokens', () => {
  it('blanks every token it is given', () => {
    expect(
      withoutOAuthTokens({
        providerId: 'google',
        accessToken: 'a',
        refreshToken: 'r',
        idToken: 'i',
        accessTokenExpiresAt: new Date(),
      }),
    ).toEqual({
      providerId: 'google',
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
    });
  });

  it('leaves an update that carries no tokens alone', () => {
    expect(withoutOAuthTokens({ password: 'hash' })).toEqual({ password: 'hash' });
  });
});

describe('Google photo download', () => {
  it.each(['https://lh3.googleusercontent.com/a/x=s96-c', 'https://lh6.googleusercontent.com/a/x'])(
    'accepts %s',
    (url) => {
      expect(isGooglePhotoUrl(url)).toBe(true);
    },
  );

  it.each([
    'http://lh3.googleusercontent.com/a/x',
    'https://evil.test/a.png',
    'https://lh3.googleusercontent.com.evil.test/a',
    'https://lh3.googleusercontent.com:8443/a',
    'https://user@lh3.googleusercontent.com/a',
    'https://169.254.169.254/latest/meta-data',
  ])('refuses %s without fetching it', async (url) => {
    const fetchPhoto = vi.fn();
    expect(isGooglePhotoUrl(url)).toBe(false);
    expect(await downloadGooglePhoto(url, fetchPhoto)).toBeNull();
    expect(fetchPhoto).not.toHaveBeenCalled();
  });

  it('never follows a redirect, and gives up after a few seconds', async () => {
    const fetchPhoto = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
    await downloadGooglePhoto('https://lh3.googleusercontent.com/a/x', fetchPhoto);
    expect(fetchPhoto).toHaveBeenCalledWith(
      'https://lh3.googleusercontent.com/a/x',
      expect.objectContaining({ redirect: 'error', signal: expect.any(AbortSignal) }),
    );
  });

  it('judges the file by its first bytes, not its Content-Type', async () => {
    const jpegNamedPng = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...Array(32).fill(0)]);
    const fetchPhoto = vi
      .fn()
      .mockResolvedValue(new Response(jpegNamedPng, { headers: { 'Content-Type': 'image/png' } }));
    const photo = await downloadGooglePhoto('https://lh3.googleusercontent.com/a/x', fetchPhoto);
    expect(photo?.contentType).toBe('image/jpeg');
  });

  it('drops a photo bigger than an avatar may be', async () => {
    const huge = new Uint8Array(5 * 1024 * 1024);
    huge.set([0xff, 0xd8, 0xff, 0xe0]);
    const fetchPhoto = vi.fn().mockResolvedValue(new Response(huge));
    expect(
      await downloadGooglePhoto('https://lh3.googleusercontent.com/a/x', fetchPhoto),
    ).toBeNull();
  });
});
