import { mkdirSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { findWorkspaceId, firstLinkMatching, signedInPage, type Persona } from './session';

/**
 * Every route, as each person who sees it, at a phone and a desktop width: it must load, show its
 * heading, raise no errors and not scroll sideways. Set E2E_SCREENSHOTS=1 to also save full-page
 * screenshots to docs/screenshots (E2E_WIDTHS picks the widths, E2E_ONLY filters by name).
 */
const SCREENSHOTS = process.env.E2E_SCREENSHOTS === '1';
const WIDTHS = (
  process.env.E2E_WIDTHS ?? (SCREENSHOTS ? '390,768,1024,1280,1440,1920' : '390,1440')
)
  .split(',')
  .map(Number);
const ONLY = process.env.E2E_ONLY ? new RegExp(process.env.E2E_ONLY) : null;
const OUT_DIR = 'docs/screenshots';

type Screen = { name: string; persona: Persona | null; path: (ids: Ids) => string };
type Ids = { workspace: string; statement: string; request: string; poll: string };

const SCREENS: Screen[] = [
  { name: 'sign-in', persona: null, path: () => '/sign-in' },
  { name: 'sign-up', persona: null, path: () => '/sign-up' },
  { name: 'forgot-password', persona: null, path: () => '/forgot-password' },
  { name: 'invitation-signed-out', persona: null, path: () => '/invitations/seed-token-1' },
  { name: 'home', persona: 'admin', path: () => '/' },
  { name: 'dashboard-admin', persona: 'admin', path: (ids) => `/workspaces/${ids.workspace}` },
  {
    name: 'dashboard-treasurer',
    persona: 'treasurer',
    path: (ids) => `/workspaces/${ids.workspace}`,
  },
  { name: 'dashboard-staff', persona: 'staff', path: (ids) => `/workspaces/${ids.workspace}` },
  {
    name: 'dashboard-resident',
    persona: 'resident',
    path: (ids) => `/workspaces/${ids.workspace}`,
  },
  { name: 'members', persona: 'admin', path: (ids) => `/workspaces/${ids.workspace}/members` },
  { name: 'units', persona: 'admin', path: (ids) => `/workspaces/${ids.workspace}/units` },
  { name: 'statement', persona: 'admin', path: (ids) => ids.statement },
  { name: 'statement-resident', persona: 'resident', path: (ids) => ids.statement },
  { name: 'finance', persona: 'admin', path: (ids) => `/workspaces/${ids.workspace}/finance` },
  {
    name: 'expenses',
    persona: 'admin',
    path: (ids) => `/workspaces/${ids.workspace}/expenses?period=2026-10`,
  },
  {
    name: 'maintenance',
    persona: 'admin',
    path: (ids) => `/workspaces/${ids.workspace}/maintenance`,
  },
  {
    name: 'maintenance-staff',
    persona: 'staff',
    path: (ids) => `/workspaces/${ids.workspace}/maintenance`,
  },
  {
    name: 'maintenance-resident',
    persona: 'resident',
    path: (ids) => `/workspaces/${ids.workspace}/maintenance`,
  },
  { name: 'maintenance-detail', persona: 'admin', path: (ids) => ids.request },
  {
    name: 'announcements',
    persona: 'admin',
    path: (ids) => `/workspaces/${ids.workspace}/announcements`,
  },
  {
    name: 'announcements-resident',
    persona: 'resident',
    path: (ids) => `/workspaces/${ids.workspace}/announcements`,
  },
  { name: 'polls', persona: 'admin', path: (ids) => `/workspaces/${ids.workspace}/polls` },
  { name: 'poll-detail', persona: 'admin', path: (ids) => ids.poll },
  { name: 'poll-detail-resident', persona: 'resident', path: (ids) => ids.poll },
  { name: 'audit', persona: 'admin', path: (ids) => `/workspaces/${ids.workspace}/audit` },
  { name: 'search', persona: 'admin', path: (ids) => `/workspaces/${ids.workspace}/search?q=a-30` },
  { name: 'profile', persona: 'admin', path: () => '/profile' },
];

async function overflowOf(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll('body *')]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 0 && (box.right > width + 1 || box.left < -1);
      })
      .filter((element) => !element.closest('[data-scroll-x], table, dialog:not([open])'))
      .slice(0, 5)
      .map(
        (element) => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 80)}`,
      );
    return { scrolls: document.documentElement.scrollWidth > width + 1, offenders };
  });
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

async function findIds(browser: Browser): Promise<Ids> {
  const { context, page } = await signedInPage(browser, 'admin');
  const workspace = await findWorkspaceId(page, 'Nile Tower');
  const ids: Ids = {
    workspace,
    statement:
      (await firstLinkMatching(
        page,
        `/workspaces/${workspace}/finance`,
        /\/units\/.+\/statement$/,
      )) ?? '',
    request:
      (await firstLinkMatching(
        page,
        `/workspaces/${workspace}/maintenance`,
        /\/maintenance\/[^/?]+$/,
      )) ?? '',
    poll:
      (await firstLinkMatching(page, `/workspaces/${workspace}/polls`, /\/polls\/[^/?]+$/)) ?? '',
  };
  await context.close();
  return ids;
}

let ids: Ids | null = null;

const personas = [...new Set(SCREENS.map((screen) => screen.persona))];
for (const persona of personas) {
  for (const width of WIDTHS) {
    test(`every ${persona ?? 'signed-out'} screen at ${width}px loads cleanly`, async ({
      browser,
    }) => {
      ids ??= await findIds(browser);
      const known = ids;
      expect(known.workspace, 'the seeded Nile Tower workspace').not.toBe('');
      const { context, page } = persona
        ? await signedInPage(browser, persona, width)
        : await browser
            .newContext({ viewport: { width, height: 900 } })
            .then(async (created) => ({ context: created, page: await created.newPage() }));
      const errors = collectErrors(page);

      for (const screen of SCREENS.filter((item) => item.persona === persona)) {
        if (ONLY && !ONLY.test(screen.name)) {
          continue;
        }
        await test.step(screen.name, async () => {
          const path = screen.path(known);
          expect(path, `${screen.name} has a path`).not.toBe('');
          const response = await page.goto(path);
          expect(response?.status(), `${screen.name} status`).toBeLessThan(400);
          await expect(
            page.locator('h1').filter({ visible: true }).first(),
            `${screen.name} heading`,
          ).toBeVisible();
          // Only a page that really scrolls sideways fails; the elements past the edge (which may be
          // clipped decorations) are listed to help find the cause.
          const overflow = await overflowOf(page);
          expect(
            overflow.scrolls,
            `${screen.name} at ${width}px scrolls sideways: ${overflow.offenders.join(', ')}`,
          ).toBe(false);
          if (SCREENSHOTS) {
            mkdirSync(`${OUT_DIR}/${width}`, { recursive: true });
            await page.waitForLoadState('networkidle');
            await page.screenshot({
              path: `${OUT_DIR}/${width}/${screen.name}.png`,
              fullPage: true,
            });
          }
        });
      }
      expect(errors, 'console and page errors').toEqual([]);
      await context.close();
    });
  }
}
