import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { findWorkspaceId, firstLinkMatching, signedInPage, type Persona } from './session';

const WIDTHS = (process.env.E2E_WIDTHS ?? '390,768,1024,1280,1440,1920').split(',').map(Number);
const ONLY = process.env.E2E_ONLY ? new RegExp(process.env.E2E_ONLY) : null;
const OUT_DIR = 'docs/screenshots';

type Screen = { name: string; persona: Persona | null; path: (ids: Ids) => string };
type Ids = { workspace: string; statement: string; request: string; poll: string };

const SCREENS: Screen[] = [
  { name: 'sign-in', persona: null, path: () => '/sign-in' },
  { name: 'sign-up', persona: null, path: () => '/sign-up' },
  { name: 'forgot-password', persona: null, path: () => '/forgot-password' },
  { name: 'reset-password-expired', persona: null, path: () => '/reset-password' },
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

test('screenshots of every route at every width', async ({ browser }) => {
  const { context: setup, page: setupPage } = await signedInPage(browser, 'admin');
  const workspace = await findWorkspaceId(setupPage, 'Nile Tower');
  const ids: Ids = {
    workspace,
    statement:
      (await firstLinkMatching(
        setupPage,
        `/workspaces/${workspace}/finance`,
        /\/units\/.+\/statement$/,
      )) ?? '',
    request:
      (await firstLinkMatching(
        setupPage,
        `/workspaces/${workspace}/maintenance`,
        /\/maintenance\/[^/?]+$/,
      )) ?? '',
    poll:
      (await firstLinkMatching(setupPage, `/workspaces/${workspace}/polls`, /\/polls\/[^/?]+$/)) ??
      '',
  };
  await setup.close();

  const report: Record<string, unknown>[] = [];
  const personas = [...new Set(SCREENS.map((screen) => screen.persona))];
  for (const persona of personas) {
    for (const width of WIDTHS) {
      mkdirSync(`${OUT_DIR}/${width}`, { recursive: true });
      const { context, page } = persona
        ? await signedInPage(browser, persona, width)
        : await browser
            .newContext({ viewport: { width, height: 900 } })
            .then(async (created) => ({ context: created, page: await created.newPage() }));
      for (const screen of SCREENS.filter((item) => item.persona === persona)) {
        if (ONLY && !ONLY.test(screen.name)) {
          continue;
        }
        const response = await page.goto(screen.path(ids));
        await page.waitForLoadState('networkidle');
        await page.screenshot({ path: `${OUT_DIR}/${width}/${screen.name}.png`, fullPage: true });
        report.push({
          screen: screen.name,
          width,
          status: response?.status(),
          ...(await overflowOf(page)),
        });
      }
      await context.close();
    }
  }
  writeFileSync(`${OUT_DIR}/report.json`, JSON.stringify(report, null, 2));
});
