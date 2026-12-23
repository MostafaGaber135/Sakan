import { expect, test, type Page } from '@playwright/test';

// Needs DEMO_ENABLED=true on the server (e2e/serve.sh) and the demo building seeded
// (the last step of e2e/seed.test.ts).

const DEMO_HOME = /\/workspaces\/demo-workspace$/;
const REQUEST = '/workspaces/demo-workspace/maintenance/demo-request-1';
const BANNER = 'Demo version. The data is not real.';

async function tryDemo(page: Page, role: 'an admin' | 'a resident') {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: `Try as ${role}` }).click();
  await expect(page).toHaveURL(DEMO_HOME);
  await expect(page.getByText(BANNER)).toBeVisible();
}

async function commentOnRequest(page: Page) {
  await page.goto(REQUEST);
  await page.getByLabel('Add a comment').fill('هل تم إصلاح التسريب؟');
  await page.getByRole('button', { name: 'Comment', exact: true }).click();
}

test.describe('demo', () => {
  test('one click opens the dashboard, and a change is refused politely', async ({ page }) => {
    await tryDemo(page, 'an admin');
    await expect(page.getByText('كمبوند النخيل').first()).toBeVisible();

    await commentOnRequest(page);

    const notice = page.getByRole('status').filter({ hasText: 'Not saved' });
    await expect(notice).toBeVisible();
    await expect(page).toHaveURL(/demo=blocked/);
    await expect(page.getByText('هل تم إصلاح التسريب؟', { exact: true })).toHaveCount(0);

    await notice.getByRole('button', { name: 'Dismiss' }).click();
    await expect(notice).toBeHidden();
    await expect(page).not.toHaveURL(/demo=blocked/);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    // Pages with a loading screen need JavaScript to show their content, so this uses the
    // profile page, which has none: changing the shared account's password must be refused.
    test('the buttons and the refusal still work as plain form posts', async ({ page }) => {
      await tryDemo(page, 'an admin');
      await page.goto('/profile');

      await page.getByLabel('Current password').fill('Not-the-password-1');
      await page.getByLabel('New password', { exact: true }).fill('Taken-Over-2');
      await page.getByLabel('Repeat new password').fill('Taken-Over-2');
      await page.getByRole('button', { name: 'Change password' }).click();

      await expect(page).toHaveURL(/\/profile\?demo=blocked/);
      await expect(page.getByRole('status').filter({ hasText: 'Not saved' })).toBeVisible();
      await expect(page.getByText(BANNER)).toBeVisible();
    });
  });

  test('exit signs the visitor out', async ({ page }) => {
    await tryDemo(page, 'a resident');

    await page.getByRole('button', { name: 'Exit' }).click();

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByText(BANNER)).toHaveCount(0);
  });
});
