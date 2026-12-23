import { expect, test, type Page } from '@playwright/test';
import { BASE_URL } from './playwright.config';

// Needs DEMO_ENABLED=true on the server (e2e/serve.sh) and both demo workspaces seeded
// (the last step of e2e/seed.test.ts). Tests run in English unless they switch to Arabic.

const ENGLISH_HOME = /\/workspaces\/demo-en-workspace$/;
const ARABIC_HOME = /\/workspaces\/demo-workspace$/;
const ENGLISH_REQUEST = '/workspaces/demo-en-workspace/maintenance/demo-en-request-1';
const BANNER = 'Demo version. The data is not real.';
const ARABIC_BANNER = 'نسخة تجريبية، البيانات غير حقيقية';

async function tryDemo(page: Page, role: 'an admin' | 'a resident') {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: `Try as ${role}` }).click();
  await expect(page).toHaveURL(ENGLISH_HOME);
  await expect(page.getByText(BANNER)).toBeVisible();
}

async function readInArabic(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sakan-locale', value: 'ar', url: BASE_URL, sameSite: 'Lax' }]);
}

test.describe('demo', () => {
  test('one click opens the English dashboard, and a change is refused politely', async ({
    page,
  }) => {
    await tryDemo(page, 'an admin');
    await expect(page.getByText('Palm Compound').first()).toBeVisible();
    await expect(page.getByText('كمبوند النخيل')).toHaveCount(0);

    await page.goto(ENGLISH_REQUEST);
    await expect(page.getByText('Water leak in the bathroom ceiling').first()).toBeVisible();
    await page.getByLabel('Add a comment').fill('Has the leak been fixed?');
    await page.getByRole('button', { name: 'Comment', exact: true }).click();

    const notice = page.getByRole('status').filter({ hasText: 'Not saved' });
    await expect(notice).toBeVisible();
    await expect(page).toHaveURL(/demo=blocked/);
    await expect(page.getByText('Has the leak been fixed?', { exact: true })).toHaveCount(0);

    await notice.getByRole('button', { name: 'Dismiss' }).click();
    await expect(notice).toBeHidden();
    await expect(page).not.toHaveURL(/demo=blocked/);
  });

  test('an Arabic visitor opens the Arabic workspace', async ({ page }) => {
    await readInArabic(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'جرّب كساكن' }).click();

    await expect(page).toHaveURL(ARABIC_HOME);
    await expect(page.getByText(ARABIC_BANNER)).toBeVisible();
    await expect(page.getByText('كمبوند النخيل').first()).toBeVisible();
    await expect(page.getByText('Palm Compound')).toHaveCount(0);
  });

  test('switching language moves the visitor to the same role in the other workspace', async ({
    page,
  }) => {
    await tryDemo(page, 'an admin');

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitemradio', { name: 'العربية' }).click();

    await expect(page).toHaveURL(ARABIC_HOME);
    await expect(page.getByText(ARABIC_BANNER)).toBeVisible();
    await expect(page.getByText('كمبوند النخيل').first()).toBeVisible();
    // Still the admin, now under the Arabic name.
    await page.getByRole('button', { name: 'قائمة الحساب' }).click();
    await expect(page.getByText('أحمد عبد الحميد').first()).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'قائمة الحساب' }).click();
    await page.getByRole('menuitemradio', { name: 'English' }).click();
    await expect(page).toHaveURL(ENGLISH_HOME);
    await expect(page.getByText('Palm Compound').first()).toBeVisible();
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
