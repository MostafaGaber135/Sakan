import { expect, test, type Page } from '@playwright/test';
import { BASE_URL } from './playwright.config';
import { findWorkspaceId, signedInPage, waitForPage } from './session';

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** The first unit's statement in the Finance balances, as a path. */
async function firstStatementPath(page: Page, workspace: string) {
  await page.goto(`/workspaces/${workspace}/finance`);
  const href = await page.locator('main a[href*="/statement"]').first().getAttribute('href');
  expect(href).toBeTruthy();
  return href!;
}

/**
 * Scrolls the page top to bottom. At each stop, checks that Sakai's button sits inside the bar it
 * belongs to, and that nothing covers any table cell or list row shown between the bars. Returns
 * what was wrong, without the cells' text (names and balances).
 */
function scanForCoveredData(page: Page) {
  return page.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    const isShown = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden';
    };
    const problems: string[] = [];
    const launchers = [...document.querySelectorAll('[data-sakai-launcher]')].filter(isShown);
    if (launchers.length !== 1) {
      problems.push(`expected one Sakai button on screen, found ${launchers.length}`);
    }
    const stuck = [...document.querySelectorAll('body *')].filter((element) =>
      ['fixed', 'sticky'].includes(getComputedStyle(element).position),
    );
    const last = document.documentElement.scrollHeight - innerHeight;
    for (let y = 0; ; y = Math.min(y + Math.round(innerHeight / 3), last)) {
      scrollTo(0, y);
      await frame();
      await frame();
      for (const launcher of launchers) {
        const bar = launcher.closest('header');
        const inner = launcher.getBoundingClientRect();
        const outer = bar?.getBoundingClientRect();
        const inside =
          outer &&
          inner.top >= outer.top - 1 &&
          inner.bottom <= outer.bottom + 1 &&
          inner.left >= outer.left - 1 &&
          inner.right <= outer.right + 1;
        if (!inside) {
          problems.push(`Sakai's button is outside its bar at scroll ${y}`);
        }
      }
      // The area between the bars stuck to the top and the bottom (tab bar).
      let top = 0;
      let bottom = innerHeight;
      for (const element of stuck.filter(isShown)) {
        const rect = element.getBoundingClientRect();
        if (rect.top <= 1 && rect.bottom < innerHeight / 2) top = Math.max(top, rect.bottom);
        if (rect.bottom >= innerHeight - 1 && rect.top > innerHeight / 2) {
          bottom = Math.min(bottom, rect.top);
        }
      }
      const cells = [...document.querySelectorAll('main td, main li')].filter(isShown);
      cells.forEach((cell, index) => {
        const rect = cell.getBoundingClientRect();
        if (rect.top < top || rect.bottom > bottom) {
          return;
        }
        const middle = (rect.top + rect.bottom) / 2;
        for (const x of [rect.left + 2, (rect.left + rect.right) / 2, rect.right - 2]) {
          const hit = document.elementFromPoint(x, middle);
          if (hit && !cell.contains(hit)) {
            const by = hit.closest('[data-sakai-launcher]') ? 'Sakai' : hit.tagName.toLowerCase();
            problems.push(
              `${cell.tagName.toLowerCase()} #${index} covered by ${by} at scroll ${y}`,
            );
            return;
          }
        }
      });
      if (y >= last) {
        break;
      }
    }
    scrollTo(0, 0);
    return problems;
  });
}

/**
 * The Finance page, once it has settled. Pages are rendered again in the browser just after they
 * load, so for a moment the form is there twice; wait until there is one.
 */
async function openFinance(page: Page, workspace: string, reload = false) {
  if (reload) {
    await page.reload();
  } else {
    await page.goto(`/workspaces/${workspace}/finance`);
  }
  await waitForPage(page);
  await expect(page.getByLabel('Monthly rate')).toHaveCount(1);
  return page.getByLabel('Monthly rate');
}

test.describe('final polish', () => {
  for (const width of [390, 1440]) {
    for (const locale of ['en', 'ar'] as const) {
      test(`Sakai's button never covers the statement at ${width}px in ${locale}`, async ({
        browser,
      }) => {
        const { context, page } = await signedInPage(browser, 'admin', width);
        const errors = collectErrors(page);
        const workspace = await findWorkspaceId(page, 'Nile Tower');
        const statement = await firstStatementPath(page, workspace);
        await context.addCookies([
          { name: 'sakan-locale', value: locale, url: BASE_URL, sameSite: 'Lax' },
        ]);
        await page.goto(`${statement}?range=all`);
        await waitForPage(page);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);

        expect(await scanForCoveredData(page)).toEqual([]);
        expect(errors).toEqual([]);
        await context.close();
      });
    }
  }

  for (const section of ['finance', 'maintenance']) {
    for (const locale of ['en', 'ar'] as const) {
      test(`the page action never covers the ${section} list on a phone in ${locale}`, async ({
        browser,
      }) => {
        const { context, page } = await signedInPage(browser, 'admin', 390);
        const errors = collectErrors(page);
        const workspace = await findWorkspaceId(page, 'Nile Tower');
        await context.addCookies([
          { name: 'sakan-locale', value: locale, url: BASE_URL, sameSite: 'Lax' },
        ]);
        await page.goto(`/workspaces/${workspace}/${section}`);
        await waitForPage(page);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);

        // In the header, beside Sakai's button: never over the list.
        const action = page.locator('[data-header-action]');
        await expect(action).toBeVisible();
        expect(await action.evaluate((element) => element.closest('header') !== null)).toBe(true);
        expect(await page.locator('main li').count()).toBeGreaterThan(0);
        expect(await scanForCoveredData(page)).toEqual([]);
        expect(errors).toEqual([]);
        await context.close();
      });
    }
  }

  test('"Record payment" in the phone header opens the form with the amount focused', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'treasurer', 390);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/finance`);
    await waitForPage(page);

    await page.locator('[data-header-action]').click();

    await expect(page).toHaveURL(/#record-payment$/);
    await expect(page.locator('#record-payment').getByLabel('Amount')).toBeFocused();
    await context.close();
  });

  test('a unit in the Finance balances links to its statement', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'treasurer');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/finance`);
    const table = page.getByRole('table');
    const firstRow = table.locator('tbody tr').first();
    const unitLink = firstRow.locator('td').first().getByRole('link');
    const label = (await unitLink.innerText()).trim();

    await unitLink.click();

    await page.waitForURL(/\/units\/[^/]+\/statement$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(label.split(' · ')[0]);
    await context.close();
  });

  test('"Record payment" on a statement opens the form with the unit chosen and the amount focused', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'treasurer');
    const errors = collectErrors(page);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    // A unit further down the list, so the form starts on another unit.
    await page.goto(`/workspaces/${workspace}/finance`);
    const links = page.locator('main table a[href*="/statement"]');
    const statement = await links.nth((await links.count()) - 1).getAttribute('href');
    const unitId = statement!.match(/\/units\/([^/]+)\/statement/)![1];
    await page.goto(statement!);
    await waitForPage(page);

    await page.getByRole('link', { name: 'Record payment' }).click();

    await page.waitForURL((url) => url.searchParams.get('unit') === unitId);
    expect(new URL(page.url()).hash).toBe('#record-payment');
    const card = page.locator('#record-payment');
    await expect(card.getByLabel('Unit')).toHaveValue(unitId);
    await expect(card.getByLabel('Amount')).toBeFocused();
    await expect(card.getByLabel('Amount')).toBeInViewport();
    expect(errors).toEqual([]);
    await context.close();
  });

  test('changing the fee rate asks first, with the old rate, the new rate and the new total', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const errors = collectErrors(page);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    const rate = await openFinance(page, workspace);
    const original = await rate.inputValue();
    const confirm = page.getByRole('dialog', { name: 'Change the fee rate?' });

    // A payment typed into the rate field by mistake: asked about, warned about, then kept.
    await rate.fill('2062.50');
    await page.getByRole('button', { name: 'Save fee plan' }).click();
    await expect(confirm).toBeVisible();
    await expect(confirm.getByTestId('current-rate')).toContainText(
      Number(original.replace(/,/g, '')).toLocaleString('en-US', { minimumFractionDigits: 2 }),
    );
    await expect(confirm.getByTestId('new-rate')).toContainText('2,062.50');
    await expect(confirm.getByTestId('new-total')).toContainText('EGP');
    await expect(confirm.getByRole('alert')).toContainText('times the current one');
    await confirm.getByRole('button', { name: 'Keep current rate' }).click();
    await expect(confirm).toBeHidden();
    await expect(await openFinance(page, workspace, true)).toHaveValue(original);

    // A real change, saved with Enter, then put back.
    const changed = (Number(original.replace(/,/g, '')) + 0.5).toFixed(2);
    await rate.fill(changed);
    await rate.press('Enter');
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole('alert')).toHaveCount(0);
    await confirm.getByRole('button', { name: 'Change rate' }).click();
    await expect(page.getByText('Fee plan saved').first()).toBeVisible();
    await expect(await openFinance(page, workspace, true)).toHaveValue(changed);

    await rate.fill(original);
    await page.getByRole('button', { name: 'Save fee plan' }).click();
    await confirm.getByRole('button', { name: 'Change rate' }).click();
    await expect(page.getByText('Fee plan saved').first()).toBeVisible();
    await expect(await openFinance(page, workspace, true)).toHaveValue(original);
    expect(errors).toEqual([]);
    await context.close();
  });
});
