import type { Browser, Page } from '@playwright/test';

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

export async function signedInPage(browser: Browser, persona: Persona, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await signIn(page, persona);
  return { context, page };
}

export async function findWorkspaceId(page: Page, name: string) {
  await page.goto('/');
  const href = await page.getByRole('link', { name: new RegExp(name) }).first().getAttribute('href');
  return href?.split('/')[2] ?? '';
}

export async function firstLinkMatching(page: Page, path: string, pattern: RegExp) {
  await page.goto(path);
  const hrefs = await page
    .locator('a')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  return hrefs.find((href) => pattern.test(href)) ?? null;
}
