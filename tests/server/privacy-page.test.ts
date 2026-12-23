import { renderToReadableStream, renderToString } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRIVACY_PATH } from '@/lib/paths';
import { dictionaryFor } from '@/lib/i18n';

/** A visitor with no session cookie, whose browser asks for `language`. */
const visitor = vi.hoisted(() => ({ language: 'en' }));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
  headers: async () => new Headers({ 'accept-language': visitor.language }),
}));

// The page must never ask who is signed in: any of these would send a visitor away.
vi.mock('@/server/auth/session', () => ({
  getSession: vi.fn(async () => {
    throw new Error('the privacy page read the session');
  }),
  requireUser: vi.fn(async () => {
    throw new Error('the privacy page required a user');
  }),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirected to ${to}`);
  }),
}));
vi.mock('@/server/actions/locale', () => ({ setLocaleAction: vi.fn() }));

const { default: PrivacyPage, generateMetadata } = await import('@/app/privacy/page');
const { AuthFrame } = await import('@/components/auth/auth-frame');
const { proxy } = await import('@/proxy');

async function renderPage() {
  return renderToString(await PrivacyPage());
}

describe('privacy page', () => {
  beforeEach(() => {
    visitor.language = 'en';
  });

  it('opens for a signed-out visitor, in English', async () => {
    const html = await renderPage();
    const text = dictionaryFor('en').privacy;

    expect(html).toContain(text.title);
    expect(html).toContain('href="mailto:mostafagaber1234560@gmail.com"');
    for (const section of text.sections) {
      expect(html).toContain(`id="${section.id}"`);
    }
    expect(html).toContain('Anthropic');
    await expect(generateMetadata()).resolves.toEqual({ title: 'Privacy policy · Sakan' });
  });

  it('opens for a signed-out visitor, in Arabic', async () => {
    visitor.language = 'ar';
    const html = await renderPage();

    expect(html).toContain(dictionaryFor('ar').privacy.title);
    expect(html).toContain('mostafagaber1234560@gmail.com');
    // The switch offers the other language.
    expect(html).toContain('English');
  });

  it('is not redirected by the proxy', async () => {
    const response = await proxy(new NextRequest(`https://sakan.example${PRIVACY_PATH}`));

    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
  });

  it('is linked from the frame around the sign-in and sign-up pages', async () => {
    // The frame holds async parts, so it is rendered to the end before reading it.
    const stream = await renderToReadableStream(await AuthFrame({ children: null }));
    await stream.allReady;
    const html = await new Response(stream).text();

    expect(html).toContain(`href="${PRIVACY_PATH}"`);
    expect(html).toContain(dictionaryFor('en').privacy.link);
  });
});

describe('privacy dictionaries', () => {
  it('has the same sections in both languages', () => {
    const ids = (locale: 'ar' | 'en') =>
      dictionaryFor(locale).privacy.sections.map((section) => [
        section.id,
        section.items?.length ?? 0,
        section.paragraphs.length,
      ]);

    expect(ids('ar')).toEqual(ids('en'));
  });
});
