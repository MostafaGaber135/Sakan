import { expect, test } from '@playwright/test';
import { findWorkspaceId, signedInPage, waitForPage } from './session';

// Pages keep the HTML the server sent. React used to throw it away and render each workspace page
// again in the browser about 250 ms after it opened: the motion features loaded late and changed
// a context while the page was still hydrating (see components/motion/motion-provider.tsx). It
// happened on most loads, not all, so each page is opened a few times.
const PAGES = ['', '/finance', '/members'];
const LOADS = 3;

test.describe('hydration', () => {
  test('workspace pages keep their server HTML after they open', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    // Mark every element as the HTML finishes loading (streamed parts included: they are moved
    // into place, not made again), then count elements made later inside <main>.
    await context.addInitScript(() => {
      const probe = { madeLater: 0 };
      (window as unknown as { probe: typeof probe }).probe = probe;
      document.addEventListener('DOMContentLoaded', () => {
        const fromServer = new WeakSet(document.querySelectorAll('*'));
        new MutationObserver((records) => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (!(node instanceof Element) || fromServer.has(node) || !node.closest('main')) {
                continue;
              }
              probe.madeLater += 1 + node.querySelectorAll('*').length;
            }
          }
        }).observe(document.body, { childList: true, subtree: true });
      });
    });

    for (const section of PAGES) {
      for (let load = 1; load <= LOADS; load++) {
        await page.goto(`/workspaces/${workspace}${section}`);
        await waitForPage(page);
        // The old re-render came 30-320 ms after load; give it well over that.
        await page.waitForTimeout(1500);
        const { total, madeLater } = await page.evaluate(() => ({
          total: document.querySelectorAll('main *').length,
          madeLater: (window as unknown as { probe: { madeLater: number } }).probe.madeLater,
        }));

        expect(total, `page content on ${section || 'home'}`).toBeGreaterThan(50);
        expect(madeLater, `elements rendered again on ${section || 'home'}, load ${load}`).toBe(0);
      }
    }
    await context.close();
  });
});
