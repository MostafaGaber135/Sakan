import { expect, test, type Page } from '@playwright/test';
import { findWorkspaceId, signedInPage, waitForPage } from './session';

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

test.describe('ledger', () => {
  test('a double click records one payment', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'treasurer');
    const errors = collectErrors(page);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/finance#record-payment`);
    await waitForPage(page);
    const card = page.locator('#record-payment');
    const unitId = await card.getByLabel('Unit').inputValue();
    // An amount of its own, so an earlier run's payment is never counted.
    const amount = `7.${String((Date.now() % 90) + 10)}`;
    const escaped = amount.replace('.', '\\.');
    // The amount on its own, not the tail of a bigger number such as a balance of 1,207.53.
    const pattern = new RegExp(`(^|[^\\d,.])${escaped}(?!\\d)`);
    await card.getByLabel('Amount').fill(amount);

    await card.getByRole('button', { name: new RegExp(`^Record EGP ${escaped}`) }).dblclick();

    await expect(page.getByText(/Payment (already )?recorded/).first()).toBeVisible();
    await expect(card.getByLabel('Amount')).toHaveValue('');
    await page.goto(`/workspaces/${workspace}/units/${unitId}/statement?range=all`);
    await expect(page.getByRole('row', { name: pattern })).toHaveCount(1);
    expect(errors).toEqual([]);
    await context.close();
  });

  test('a wrong charge is cancelled with a reason and charged again by hand', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const errors = collectErrors(page);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/finance`);
    const statement = await page.locator('a[href*="/statement"]').first().getAttribute('href');
    await page.goto(`${statement}?range=all`);

    const fee = page.getByRole('row', { name: /Monthly fee — 2026-10/ }).first();
    await fee.getByRole('button', { name: 'Cancel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cancel this charge?' });
    await dialog.getByLabel('Reason').fill('Charged by mistake');
    await dialog.getByRole('button', { name: 'Cancel it' }).click();
    await expect(dialog).toBeHidden();
    // Newest first: the cancellation just made.
    const cancellation = page
      .getByRole('row', { name: /Charge cancelled: 2026-10.*Charged by mistake/ })
      .first();
    await expect(cancellation).toBeVisible();
    // The note is typed by a person, in either language: isolated from the text around it.
    await expect(cancellation.locator('bdi', { hasText: 'Charged by mistake' })).toHaveCount(1);

    await page
      .getByRole('row', { name: /Monthly fee — 2026-10/ })
      .getByRole('button', { name: 'Charge again' })
      .click();
    const again = page.getByRole('dialog', { name: 'Charge 2026-10 again?' });
    await again.getByRole('button', { name: 'Charge it' }).click();
    await expect(again).toBeHidden();
    await expect(page.getByRole('row', { name: /Monthly fee — 2026-10/ })).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Charge again' })).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  });
});
