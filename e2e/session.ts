import type { Browser, BrowserContext, Page } from '@playwright/test';
import { ENGLISH } from './playwright.config';

export const DEMO_PASSWORD = 'password123';

export const PEOPLE = {
  admin: 'mostafa.gaber@gmail.com',
  treasurer: 'mariam.adel@gmail.com',
  staff: 'ahmed.samir@gmail.com',
  resident: 'laila.gaber@gmail.com',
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

// Sign-in is rate limited per IP, so each persona signs in once per run and later tests reuse it.
const savedSessions = new Map<Persona, StorageState>();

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

export async function firstLinkMatching(page: Page, path: string, pattern: RegExp) {
  await page.goto(path);
  const hrefs = await page
    .locator('a')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  return hrefs.find((href) => pattern.test(href)) ?? null;
}

/**
 * Waits until a page has fully streamed in: its loading screen is gone and no streamed part is
 * still parked, hidden, waiting to replace it. Until then a form can briefly exist twice.
 */
export async function waitForPage(page: Page) {
  await page.waitForFunction(
    () =>
      !document.querySelector('[aria-busy="true"][aria-label]') &&
      !document.querySelector('div[hidden][id^="S:"]'),
  );
}
