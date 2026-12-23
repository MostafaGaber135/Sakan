import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { ENGLISH } from './playwright.config';

export const DEMO_PASSWORD = 'password123';

export const PEOPLE = {
  admin: 'mostafa.gaber@example.com',
  treasurer: 'mariam.adel@example.com',
  staff: 'ahmed.samir@example.com',
  resident: 'laila.gaber@example.com',
} as const;

export type Persona = keyof typeof PEOPLE;

export async function signIn(page: Page, persona: Persona) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(PEOPLE[persona]);
  await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'));
}

type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;

// Sign-in is rate limited per IP, so each persona signs in once per run and the rest reuse it. The
// sessions are kept on disk, because Playwright starts a new worker (with empty memory) after a
// failed test; global-setup.ts empties the folder when a run starts.
export const SESSIONS_DIR = 'test-results/.sessions';

const savedSessions = {
  get(persona: Persona): StorageState | undefined {
    const file = `${SESSIONS_DIR}/${persona}.json`;
    return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as StorageState) : undefined;
  },
  set(persona: Persona, state: StorageState) {
    mkdirSync(SESSIONS_DIR, { recursive: true });
    writeFileSync(`${SESSIONS_DIR}/${persona}.json`, JSON.stringify(state));
  },
};

type SignedInOptions = { width?: number; fresh?: boolean };

export async function signedInPage(
  browser: Browser,
  persona: Persona,
  widthOrOptions: number | SignedInOptions = {},
) {
  const { width = 1440, fresh = false } =
    typeof widthOrOptions === 'number' ? { width: widthOrOptions } : widthOrOptions;
  const saved = fresh ? undefined : savedSessions.get(persona);
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    storageState: saved ?? ENGLISH,
  });
  const page = await context.newPage();
  if (saved) {
    await page.goto('/');
    return { context, page };
  }
  await signIn(page, persona);
  if (!fresh) {
    savedSessions.set(persona, await context.storageState());
  }
  return { context, page };
}

export async function findWorkspaceId(page: Page, name: string) {
  await page.goto('/');
  const href = await page
    .getByRole('link', { name: new RegExp(name) })
    .first()
    .getAttribute('href');
  return href?.split('/')[2] ?? '';
}

/** The first link on a page whose href matches, waiting for the page to finish streaming. */
export async function firstLinkMatching(page: Page, path: string, pattern: RegExp) {
  await page.goto(path);
  await waitForPage(page);
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const hrefs = await page
      .locator('a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    const match = hrefs.find((href) => pattern.test(href));
    if (match) {
      return match;
    }
    await page.waitForTimeout(250);
  }
  return null;
}

/** Waits until the page has fully streamed in, so a form isn't briefly on the page twice. */
export async function waitForPage(page: Page) {
  await page.waitForFunction(
    () =>
      !document.querySelector('[aria-busy="true"][aria-label]') &&
      !document.querySelector('div[hidden][id^="S:"]'),
  );
}
