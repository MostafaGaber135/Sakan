import { expect, test, type Page } from '@playwright/test';
import { DEMO_PASSWORD, findWorkspaceId, signedInPage, waitForPage } from './session';

const MOBILE_WIDTH = 390;
const NEW_PASSWORD = 'Nile-Tower-7';

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
}

test.describe('auth', () => {
  test('password field has a show/hide toggle and the rules checklist', async ({ page }) => {
    await page.goto('/sign-up');
    const password = page.getByLabel('Password', { exact: true });
    await password.fill('abc');
    await expect(password).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).first().click();
    await expect(password).toHaveAttribute('type', 'text');
    for (const rule of [
      'At least 8 characters',
      'Uppercase and lowercase letters',
      'At least one number',
    ]) {
      await expect(page.locator('li', { hasText: rule })).toBeVisible();
    }
  });

  test('sign-up validates every field inline and keeps typed passwords', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Name must be at least 2 characters.')).toBeVisible();
    await expect(page.getByText('Enter your email.')).toBeVisible();
    await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm password').fill('Different-1');
    await page.getByLabel('Confirm password').blur();
    await expect(page.getByText("Passwords don't match.")).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue(NEW_PASSWORD);
  });

  test('sign-up asks to activate the email before any session exists', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByLabel('Full name').fill('Regression Tester');
    await page.getByLabel('Email').fill(`regression-${Date.now()}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send a new code' })).toBeVisible();

    const code = page.getByLabel('Code from the email');
    await code.fill('٤٨٢ ٩١٣');
    await expect(code).toHaveValue('482913');
    await page.getByRole('button', { name: 'Activate account' }).click();
    await expect(
      page.getByText('That code is not right. Check the latest email and try again.'),
    ).toBeVisible();
    await page.goto('/');
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('a wrong password keeps the typed password and shows an inline error', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill('mostafa.gaber@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Wrong-password-1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('Wrong-password-1');
  });

  test('auth pages show the side panel on desktop only', async ({ browser }) => {
    for (const [width, visible] of [
      [1280, true],
      [MOBILE_WIDTH, false],
    ] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto('/sign-in');
      const panel = page.getByText('Run your building like everyone can see the books.');
      await (visible ? expect(panel).toBeVisible() : expect(panel).toBeHidden());
      await context.close();
    }
  });
});

test.describe('admin workspace', () => {
  test('dialog buttons open their dialogs (invite, add building, add unit, record expense)', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const errors = collectErrors(page);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    const cases = [
      ['members', 'Invite member', 'Invite member'],
      ['units', 'Add building', 'Add building'],
      ['units', 'Add unit', 'Add unit'],
      ['expenses', 'Record expense', 'Record expense'],
    ] as const;
    for (const [section, button, title] of cases) {
      await page.goto(`/workspaces/${workspace}/${section}`);
      await page.getByRole('link', { name: button, exact: true }).last().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByRole('dialog').getByRole('heading', { name: title })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
    }
    expect(errors).toEqual([]);
    await context.close();
  });

  test('expenses page has exactly one record button and no inline form', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/expenses?period=2026-12`);
    await waitForPage(page);
    await expect(page.getByRole('link', { name: 'Record expense' })).toHaveCount(1);
    await expect(page.getByLabel('Description')).toBeHidden();
    await context.close();
  });

  test('a refused unit keeps what was typed, and an old error goes once fixed or closed', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/units`);
    await waitForPage(page);
    await page.getByRole('link', { name: 'Add unit', exact: true }).last().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Building').selectOption({ label: 'Building A' });
    await dialog.getByLabel('Unit number').fill('A-101');
    await dialog.getByLabel('Area (m²)').fill('77');
    await dialog.getByRole('button', { name: 'Add unit' }).click();
    await expect(
      dialog.getByText('This building already has a unit with this number.'),
    ).toBeVisible();
    await expect(dialog.getByLabel('Unit number')).toHaveValue('A-101');
    await expect(dialog.getByLabel('Area (m²)')).toHaveValue('77');

    await dialog.getByLabel('Unit number').fill('A-999');
    await expect(
      dialog.getByText('This building already has a unit with this number.'),
    ).toBeHidden();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('link', { name: 'Add unit', exact: true }).last().click();
    await expect(dialog.getByLabel('Unit number')).toHaveValue('');
    await context.close();
  });

  test('an expense amount error clears once fixed and is gone after closing', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/expenses`);
    await page.getByRole('link', { name: 'Record expense' }).click();
    const dialog = page.getByRole('dialog');
    const amountError = dialog.getByText('Enter an amount like 350 or 350.50.');
    await dialog.getByLabel('Description').fill('Stairs bulbs');
    await dialog.getByLabel('Amount', { exact: true }).fill('100.005');
    await dialog
      .getByRole('button', { name: /^Record/ })
      .last()
      .click();
    await expect(amountError).toBeVisible();

    await dialog.getByLabel('Amount', { exact: true }).fill('100');
    await expect(amountError).toBeHidden();
    await dialog.getByLabel('Amount', { exact: true }).fill('100.005');
    await dialog
      .getByRole('button', { name: /^Record/ })
      .last()
      .click();
    await expect(amountError).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).not.toHaveURL(/dialog=/);
    await page.getByRole('link', { name: 'Record expense' }).click();
    await expect(dialog).toBeVisible();
    await expect(amountError).toBeHidden();
    await expect(dialog.getByLabel('Description')).toHaveValue('');
    await context.close();
  });

  test('a recorded payment clears the form, and a wrong one is cancelled from the statement', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const errors = collectErrors(page);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/finance#record-payment`);
    const card = page.locator('#record-payment');
    await waitForPage(page);
    const unitId = await card.getByLabel('Unit').inputValue();
    await card.getByLabel('Amount').fill('12.34');
    await card.getByRole('button', { name: /^Record EGP 12\.34/ }).click();
    await expect(page.getByText('Payment recorded').first()).toBeVisible();
    await expect(card.getByLabel('Amount')).toHaveValue('');
    await expect(card.getByRole('button', { name: 'Record payment' })).toBeDisabled();

    await page.goto(`/workspaces/${workspace}/units/${unitId}/statement`);
    const row = page.getByRole('row', { name: /12\.34/ }).first();
    await row.getByRole('button', { name: 'Cancel' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Cancel it' }).click();
    // The app shows its own message for an empty reason, not the browser's.
    await expect(dialog.getByText('Say why it is being cancelled.')).toBeVisible();
    await dialog.getByLabel('Reason').fill('Recorded by mistake');
    await dialog.getByRole('button', { name: 'Cancel it' }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole('row', { name: /Payment cancelled.*Recorded by mistake/ }),
    ).toBeVisible();
    await expect(
      page.getByRole('row', { name: /12\.34/ }).getByText('Cancelled', { exact: true }),
    ).toHaveCount(1);
    expect(errors).toEqual([]);
    await context.close();
  });

  test('theme defaults to light and offers light, dark and system', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'Account menu' }).click();
    for (const theme of ['Light', 'Dark', 'System']) {
      await expect(page.getByRole('menuitemradio', { name: theme })).toBeVisible();
    }
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    // The theme should change right away, without waiting for the server.
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: 300 });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitemradio', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await context.close();
  });

  test('sign out ends the session', async ({ browser }) => {
    // Use a fresh session: signing out would end the shared one other tests use.
    const { context, page } = await signedInPage(browser, 'admin', { fresh: true });
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/sign-in/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/sign-in/);
    await context.close();
  });

  test('long lists are paginated', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    for (const section of ['members', 'finance', 'units']) {
      await page.goto(`/workspaces/${workspace}/${section}`);
      await expect(page.getByRole('navigation', { name: 'Pagination' }).first()).toBeVisible();
    }
    await page.goto(`/workspaces/${workspace}/members`);
    await page.getByRole('link', { name: 'Next page' }).first().click();
    await expect(page).toHaveURL(/page=2/);
    await context.close();
  });

  test('units table uses the full width when no unit is selected', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/units`);
    // Wait for the real table, not the loading skeleton.
    await expect(page.locator('table').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Units', level: 1 })).toBeVisible();
    const table = await page.locator('table').first().boundingBox();
    const header = await page.getByRole('heading', { name: 'Units', level: 1 }).boundingBox();
    const main = await page.locator('main').boundingBox();
    expect(table && main && header).toBeTruthy();
    expect(table!.width).toBeGreaterThan(main!.width * 0.8);
    await context.close();
  });

  test('a new maintenance request notifies the admin in the app', async ({ browser }) => {
    const title = `Lobby light flickers ${Date.now()}`;
    const resident = await signedInPage(browser, 'resident');
    const workspace = await findWorkspaceId(resident.page, 'Nile Tower');
    await resident.page.goto(`/workspaces/${workspace}/maintenance?dialog=report`);
    await waitForPage(resident.page);
    await resident.page.getByLabel("What's wrong?").fill(title);
    await resident.page
      .getByLabel('Details')
      .fill('The light in the lobby keeps flickering at night.');
    await resident.page.getByRole('button', { name: 'Send request' }).click();
    await resident.page.waitForURL(/\/maintenance\/[^/?]+/);
    await resident.context.close();

    const admin = await signedInPage(browser, 'admin');
    await admin.page.goto('/');
    await expect(admin.page.getByRole('link', { name: /Notifications, \d+ unread/ })).toBeVisible();
    await admin.page.goto('/notifications');
    const item = admin.page.getByRole('button', { name: new RegExp(title) });
    await expect(item).toBeVisible();
    await item.click();
    await admin.page.waitForURL(/\/maintenance\/[^/?]+/);
    await expect(admin.page.getByRole('heading', { name: title })).toBeVisible();
    await admin.page.goto('/notifications');
    await expect(admin.page.getByText('Unread')).toHaveCount(0);
    await admin.context.close();
  });

  test('comments take emoji reactions and the composer inserts emojis', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/maintenance`);
    await page
      .getByRole('link', { name: /Water leaking/ })
      .first()
      .click();
    await page.waitForURL(/\/maintenance\/[^/?]+$/);
    const comments = page.locator('section[aria-labelledby="comments-heading"] ol > li');

    await page.getByRole('button', { name: 'Add an emoji' }).click();
    await page
      .getByRole('group', { name: 'Add an emoji' })
      .getByRole('button', { name: '🎉' })
      .click();
    await expect(page.getByLabel('Add a comment')).toHaveValue('🎉');

    const firstComment = comments.first();
    await firstComment.getByRole('button', { name: 'Add a reaction' }).click();
    await firstComment
      .getByRole('group', { name: 'Add a reaction' })
      .getByRole('button', { name: '👍' })
      .click();
    const thumbs = firstComment.getByRole('button', { name: /^👍 \d+, including you$/ });
    await expect(thumbs).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    const afterReload = comments.first().getByRole('button', { name: /^👍 \d+, including you$/ });
    await expect(afterReload).toBeVisible();
    await afterReload.click();
    await expect(
      comments.first().getByRole('button', { name: /^👍 \d+, including you$/ }),
    ).toHaveCount(0);
    await context.close();
  });

  test('members chat privately and new messages arrive without a reload', async ({ browser }) => {
    const greeting = `Hello Laila ${Date.now()}`;
    const reply = `Hi Mostafa ${Date.now()}`;
    const admin = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(admin.page, 'Nile Tower');
    await admin.page.goto(`/workspaces/${workspace}/chat`);
    await admin.page.getByRole('button', { name: 'New message' }).click();
    await admin.page.getByRole('dialog').getByRole('button', { name: 'Laila Gaber' }).click();
    await admin.page.waitForURL(/\/chat\/[^/]+$/);
    await admin.page.getByLabel('Message', { exact: true }).fill(greeting);
    await admin.page.getByLabel('Message', { exact: true }).press('Enter');
    await expect(admin.page.getByRole('log').getByText(greeting)).toBeVisible();
    await expect(admin.page.getByRole('log').locator('[aria-busy="true"]')).toHaveCount(0, {
      timeout: 15_000,
    });

    const resident = await signedInPage(browser, 'resident');
    await resident.page.goto(`/workspaces/${workspace}/chat`);
    const chatLink = resident.page
      .getByRole('list', { name: 'Chats' })
      .getByRole('link', { name: /^Mostafa Gaber/ });
    await expect(chatLink.getByLabel('1 unread message')).toBeVisible();
    await chatLink.click();
    await expect(resident.page.getByRole('log').getByText(greeting)).toBeVisible();
    await resident.page.getByLabel('Message', { exact: true }).fill(reply);
    await resident.page.getByRole('button', { name: 'Send' }).click();

    await expect(admin.page.getByRole('log').getByText(reply)).toBeVisible({ timeout: 10_000 });
    await admin.context.close();
    await resident.context.close();
  });

  test('a message menu opens fully on screen on a laptop, above the composer', async ({
    browser,
  }) => {
    const note = `Menu fits ${Date.now()}`;
    const { context, page } = await signedInPage(browser, 'admin', 1280);
    await page.setViewportSize({ width: 1280, height: 640 });
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/chat`);
    await page.getByRole('button', { name: 'New message' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Laila Gaber' }).click();
    await page.waitForURL(/\/chat\/[^/]+$/);
    await page.getByLabel('Message', { exact: true }).fill(note);
    await page.getByLabel('Message', { exact: true }).press('Enter');
    const bubble = page.getByRole('log').locator('li').filter({ hasText: note }).last();
    await expect(bubble.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });

    await bubble.hover();
    await bubble.getByRole('button', { name: 'Message options' }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeInViewport({ ratio: 1 });
    // Make sure nothing covers the last item, so a click reaches it.
    await page.getByRole('menuitem', { name: 'Delete' }).click({ trial: true });
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await context.close();
  });

  test('chat messages can be edited, reacted to, starred, replied to and deleted', async ({
    browser,
  }) => {
    const original = `Water off at noon ${Date.now()}`;
    const edited = `${original} (edited)`;
    const answer = `Thanks for the heads-up ${Date.now()}`;
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/chat`);
    await page.getByRole('button', { name: 'New message' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Laila Gaber' }).click();
    await page.waitForURL(/\/chat\/[^/]+$/);
    const thread = page.getByRole('log');
    const settled = () =>
      expect(thread.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
    const bubble = (text: string) => thread.locator('li').filter({ hasText: text }).last();
    const openMenu = async (text: string) => {
      await bubble(text).hover();
      await bubble(text).getByRole('button', { name: 'Message options' }).click();
    };

    await page.getByLabel('Message', { exact: true }).fill(original);
    await page.getByLabel('Message', { exact: true }).press('Enter');
    await settled();

    await openMenu(original);
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await expect(page.getByLabel('Message', { exact: true })).toHaveValue(original);
    await page.getByLabel('Message', { exact: true }).fill(edited);
    await page.getByLabel('Message', { exact: true }).press('Enter');
    await expect(bubble(edited).getByText('Edited', { exact: true })).toBeVisible();

    await openMenu(edited);
    await page.getByRole('menuitemradio', { name: '👍' }).click();
    await expect(
      bubble(edited).getByRole('button', { name: '👍 from Mostafa Gaber' }),
    ).toBeVisible();

    await openMenu(edited);
    await page.getByRole('menuitem', { name: 'Star' }).click();
    await expect(bubble(edited).getByLabel('Starred')).toBeVisible();

    await openMenu(edited);
    await page.getByRole('menuitem', { name: 'Reply' }).click();
    await expect(page.getByText('Replying to Mostafa Gaber')).toBeVisible();
    await page.getByLabel('Message', { exact: true }).fill(answer);
    await page.getByLabel('Message', { exact: true }).press('Enter');
    await settled();
    await expect(
      bubble(answer).getByRole('button', { name: `Mostafa Gaber ${edited}` }),
    ).toBeVisible();

    await openMenu(answer);
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete for everyone' }).click();
    await expect(thread.getByText('You deleted this message')).toBeVisible();
    await expect(thread.getByText(answer)).toHaveCount(0);

    await page.getByRole('link', { name: 'Starred messages' }).click();
    await expect(page.getByRole('link').filter({ hasText: edited })).toBeVisible();
    await context.close();
  });

  test('group admins add members and rename the group, and everyone sees it happen', async ({
    browser,
  }) => {
    const name = `Roof works ${Date.now()}`;
    const renamed = `${name} 2`;
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/chat`);
    await page.getByRole('button', { name: 'New group' }).click();
    const create = page.getByRole('dialog');
    await create.getByLabel('Group name').fill(name);
    await create.getByRole('checkbox', { name: 'Laila Gaber' }).check();
    await create.getByRole('button', { name: 'Create group' }).click();
    await page.waitForURL(/\/chat\/[^/]+$/);
    const thread = page.getByRole('log');
    await expect(thread.getByText(`You created the group "${name}"`)).toBeVisible();

    await page.getByRole('button', { name: `Open info for ${name}` }).click();
    const info = page.getByRole('dialog');
    await info.getByRole('button', { name: 'Add members' }).click();
    await info.getByRole('checkbox', { name: 'Mariam Adel' }).check();
    await info.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(thread.getByText('You added Mariam Adel')).toBeVisible();

    await info.getByLabel('Group name').fill(renamed);
    await info.getByRole('button', { name: 'Save' }).click();
    await expect(thread.getByText(`You renamed the group to "${renamed}"`)).toBeVisible();
    await expect(info.getByText('Group admin', { exact: true })).toBeVisible();
    await context.close();
  });

  test('the chat composer attaches a file, shows it before sending, and offers voice notes', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/chat`);
    await page.getByRole('list', { name: 'Chats' }).getByRole('link').first().click();
    await page.waitForURL(/\/chat\/[^/]+$/);

    await expect(page.getByRole('button', { name: 'Record a voice message' })).toBeVisible();
    await page.getByLabel('Message', { exact: true }).fill('Hello');
    await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
    await page.getByLabel('Message', { exact: true }).fill('');

    await page.getByRole('button', { name: 'Attach' }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('menuitem', { name: 'Document' }).click();
    await (
      await chooser
    ).setFiles({ name: 'Lease.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });

    await expect(page.getByText('Lease.pdf')).toBeVisible();
    await expect(page.getByPlaceholder('Add a caption…')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove attachment' }).click();
    await expect(page.getByText('Lease.pdf')).toHaveCount(0);
    await context.close();
  });

  test('a member shares their location as a map that opens in Google Maps', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 30.0459, longitude: 31.2243, accuracy: 15 });
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/chat`);
    await page.getByRole('button', { name: 'New message' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Laila Gaber' }).click();
    await page.waitForURL(/\/chat\/[^/]+$/);

    await page.getByRole('button', { name: 'Attach' }).click();
    await page.getByRole('menuitem', { name: 'Location' }).click();
    const picker = page.getByRole('dialog', { name: 'Share a location' });
    await picker.getByRole('button', { name: 'Use my location' }).click();
    await picker.getByRole('button', { name: 'Use this location' }).click();
    await expect(page.getByText('Your current location')).toBeVisible();
    await page.getByRole('button', { name: 'Send' }).click();

    await page.getByRole('log').getByRole('button', { name: 'Show on the map' }).last().click();
    const viewer = page.getByRole('dialog', { name: 'Location' });
    await expect(viewer.getByRole('application', { name: 'Location' })).toHaveClass(
      /leaflet-container/,
    );
    await expect(viewer.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps?q=30.0459,31.2243',
    );
    await viewer.getByRole('button', { name: 'Close' }).last().click();
    await expect(page.getByText('Your current location')).toHaveCount(0);
    await context.close();
  });

  test('a member picks a place on the map after jumping to a governorate', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/chat`);
    await page.getByRole('button', { name: 'New message' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Laila Gaber' }).click();
    await page.waitForURL(/\/chat\/[^/]+$/);

    await page.getByRole('button', { name: 'Attach' }).click();
    await page.getByRole('menuitem', { name: 'Location' }).click();
    const picker = page.getByRole('dialog', { name: 'Share a location' });
    await expect(picker.getByRole('button', { name: 'Use this location' })).toBeDisabled();
    const mapArea = picker.getByRole('application', { name: 'Map: tap to place the pin' });
    await expect(mapArea).toHaveClass(/leaflet-container/);
    await picker.getByLabel('Governorate').selectOption({ label: 'Alexandria' });
    await mapArea.click();
    await picker.getByRole('button', { name: 'Use this location' }).click();

    await expect(page.getByText('The place you picked')).toBeVisible();
    await expect(picker).toBeHidden();
    await context.close();
  });

  test('read ticks turn to read once the other person opens the chat', async ({ browser }) => {
    const note = `Parcel at the door ${Date.now()}`;
    const admin = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(admin.page, 'Nile Tower');
    await admin.page.goto(`/workspaces/${workspace}/chat`);
    await admin.page.getByRole('button', { name: 'New message' }).click();
    await admin.page.getByRole('dialog').getByRole('button', { name: 'Laila Gaber' }).click();
    await admin.page.waitForURL(/\/chat\/[^/]+$/);
    await admin.page.getByLabel('Message', { exact: true }).fill(note);
    await admin.page.getByLabel('Message', { exact: true }).press('Enter');
    const mine = admin.page.getByRole('log').locator('li').filter({ hasText: note });
    await expect(mine.getByLabel(/^(Sent|Delivered)$/)).toBeVisible({ timeout: 15_000 });

    const resident = await signedInPage(browser, 'resident');
    await resident.page.goto(`/workspaces/${workspace}/chat`);
    await resident.page
      .getByRole('list', { name: 'Chats' })
      .getByRole('link', { name: /^Mostafa Gaber/ })
      .click();
    await expect(resident.page.getByRole('log').getByText(note)).toBeVisible();

    await expect(mine.getByLabel('Read', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(admin.page.getByText(/^last seen today at /)).toBeVisible();
    await admin.context.close();
    await resident.context.close();
  });

  test('a chat can be muted, pinned and archived, and archived chats have their own list', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'treasurer');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.goto(`/workspaces/${workspace}/chat`);
    const list = page.getByRole('list', { name: 'Chats' });
    const building = list.getByRole('link', { name: /^Building chat/ });
    await building.click();
    await page.waitForURL(/\/chat\/[^/]+$/);
    const options = page.getByRole('button', { name: 'Chat options' });

    await options.click();
    await page.getByRole('menuitem', { name: 'Always' }).click();
    await expect(building.getByLabel('Muted')).toBeVisible();

    await options.click();
    await page.getByRole('menuitem', { name: 'Pin chat' }).click();
    await expect(building.getByLabel('Pinned')).toBeVisible();

    await options.click();
    await page.getByRole('menuitem', { name: 'Archive chat' }).click();
    await expect(building).toHaveCount(0);
    await page.getByRole('button', { name: 'Archived (1)' }).click();
    await expect(list.getByRole('link', { name: /^Building chat/ })).toBeVisible();

    await options.click();
    await page.getByRole('menuitem', { name: 'Unarchive chat' }).click();
    await options.click();
    await page.getByRole('menuitem', { name: 'Unmute' }).click();
    await page.getByRole('button', { name: 'Back to chats' }).click();
    await expect(
      list.getByRole('link', { name: /^Building chat/ }).getByLabel('Muted'),
    ).toHaveCount(0);
    await context.close();
  });

  // Replies are faked in the browser, so these never call the Claude API.
  test('Sakai answers from its top bar button and keeps the conversation', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'resident');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    const sentTurns: unknown[] = [];
    await page.route('**/assistant', async (route) => {
      sentTurns.push(route.request().postDataJSON().turns);
      await route.fulfill({
        contentType: 'application/x-ndjson',
        body: [
          { type: 'lookup' },
          { type: 'text', text: 'You owe 1,250.00 EGP ' },
          { type: 'text', text: 'for unit A-301.' },
          { type: 'done', truncated: false },
        ]
          .map((event) => JSON.stringify(event))
          .join('\n'),
      });
    });
    await page.goto(`/workspaces/${workspace}`);

    await page.getByRole('button', { name: 'Ask Sakai' }).click();
    const sakai = page.getByRole('dialog');
    await sakai.getByRole('button', { name: 'How much do I owe?' }).click();
    await expect(sakai.getByText('You owe 1,250.00 EGP for unit A-301.')).toBeVisible();
    const followUps = sakai.getByRole('list', { name: 'Suggested questions' });
    await expect(followUps.getByRole('button')).toHaveCount(3);
    await expect(followUps.getByRole('button', { name: 'How much do I owe?' })).toHaveCount(0);

    await sakai.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Ask Sakai' }).click();
    await sakai.getByLabel('Ask about your building…').fill('And last month?');
    await sakai.getByLabel('Ask about your building…').press('Enter');
    await expect(sakai.getByText('You owe 1,250.00 EGP for unit A-301.')).toHaveCount(2);
    expect(sentTurns[1]).toEqual([
      { role: 'user', text: 'How much do I owe?' },
      { role: 'assistant', text: 'You owe 1,250.00 EGP for unit A-301.' },
      { role: 'user', text: 'And last month?' },
    ]);

    await page.goto(`/workspaces/${workspace}/chat`);
    await expect(page.getByRole('button', { name: 'Ask Sakai' })).toHaveCount(0);
    await context.close();
  });

  test('Sakai keeps an unanswered question in the box to send again', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'resident');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    await page.route('**/assistant', (route) => route.fulfill({ status: 429, body: 'slow down' }));
    await page.goto(`/workspaces/${workspace}`);

    await page.getByRole('button', { name: 'Ask Sakai' }).click();
    const sakai = page.getByRole('dialog');
    await sakai.getByLabel('Ask about your building…').fill('Any open requests?');
    await sakai.getByRole('button', { name: 'Send' }).click();

    await expect(sakai.getByRole('alert')).toHaveText(
      'You’ve asked a lot of questions. Try again later.',
    );
    await expect(sakai.getByLabel('Ask about your building…')).toHaveValue('Any open requests?');
    await context.close();
  });

  test('no page scrolls sideways on a phone', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin', MOBILE_WIDTH);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    for (const section of [
      '',
      '/members',
      '/units',
      '/finance',
      '/expenses',
      '/maintenance',
      '/announcements',
      '/polls',
      '/chat',
      '/audit',
    ]) {
      await page.goto(`/workspaces/${workspace}${section}`);
      expect(await horizontalOverflow(page), `overflow on ${section || 'dashboard'}`).toBe(false);
    }
    await context.close();
  });
});

test.describe('workspace address', () => {
  test('picking the address on the map keeps the create dialog open and fills the address', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 30.0459, longitude: 31.2243, accuracy: 15 });
    await context.route('https://nominatim.openstreetmap.org/**', (route) =>
      route.fulfill({
        json: { address: { road: 'Tahrir Street', suburb: 'Dokki', city: 'Giza' } },
      }),
    );
    await page.goto('/');
    await page.getByRole('link', { name: 'Create workspace' }).first().click();
    const create = page.getByRole('dialog', { name: 'Create workspace' });
    await expect(create).toBeVisible();
    await create.getByLabel('Name').fill(`Map check ${Date.now()}`);
    await create.getByLabel(/Address/).fill('26th July Street 118, Asyut');

    await create.getByRole('button', { name: 'Pick on the map' }).click();
    const map = page.getByRole('dialog', { name: "Where's the building?" });
    await expect(map).toBeVisible();
    await expect(create).toBeVisible();

    await map.getByRole('button', { name: 'Use my location' }).click();
    await map.getByRole('button', { name: 'Use this address' }).click();

    await expect(map).toBeHidden();
    await expect(create).toBeVisible();
    await expect(create.getByLabel(/Address/)).toHaveValue('Tahrir Street, Dokki, Giza');
    await expect(create.getByText('Pinned on the map')).toBeVisible();

    await create.getByRole('button', { name: 'Move the pin', exact: true }).click();
    await expect(map).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(map).toBeHidden();
    await expect(create).toBeVisible();

    await create.getByRole('button', { name: 'Create workspace' }).click();
    await page.waitForURL(/\/workspaces\/[^/]+\/units/);
    await page.goto(page.url().replace(/\/units.*$/, ''));
    await expect(page.getByRole('link', { name: 'Open on the map' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps?q=30.0459,31.2243',
    );
    await context.close();
  });
});

test.describe('platform', () => {
  test('a shared link gets an Arabic card with a generated image', async ({ request }) => {
    const page = await (await request.get('/sign-in')).text();
    expect(page).toContain('<meta property="og:title" content="سكن · إدارة العقارات"/>');
    const imageUrl = page.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    expect(imageUrl).toBeDefined();

    const image = await request.get(new URL(imageUrl!).pathname);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
    expect((await image.body()).byteLength).toBeGreaterThan(10_000);
  });

  test('icons keep their full size, even alone in a button', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin', 390);
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    for (const path of ['', '/chat', '/maintenance']) {
      await page.goto(`/workspaces/${workspace}${path}`);
      await waitForPage(page);
      const squeezed = await page.$$eval(
        'svg.lucide',
        (icons) =>
          icons
            .map((icon) => icon.getBoundingClientRect())
            .filter((box) => box.height > 0 && box.width < box.height - 1).length,
      );
      expect(squeezed, `squeezed icons on ${path || 'the dashboard'}`).toBe(0);
    }
    await context.close();
  });

  test('PWA manifest, icons, service worker and offline page are served', async ({ request }) => {
    for (const path of [
      '/manifest.webmanifest',
      '/icon/32',
      '/icon/192',
      '/icon/512',
      '/apple-icon',
      '/sw.js',
      '/offline',
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
    }
  });

  test('in Arabic, numbers use Arabic digits but email addresses keep 0-9', async ({ browser }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    await context.addCookies([{ name: 'sakan-locale', value: 'ar', url: page.url() }]);
    await page.goto('/profile');
    const fontOf = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((element) => getComputedStyle(element).fontFamily);
    expect(await fontOf('body')).toMatch(/digits/i);
    expect(await fontOf('#email-heading ~ * .latin-digits, .latin-digits')).not.toMatch(/digits/i);
    await context.close();
  });

  test('an Arabic browser gets Arabic right to left, and the account menu switches language', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
      locale: 'ar-EG',
    });
    const page = await context.newPage();
    await page.goto('/sign-in');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await page.getByLabel(/Email|البريد/).fill('mostafa.gaber@example.com');
    await page.getByLabel(/^(Password|كلمة المرور)$/).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: /^(Sign in|تسجيل الدخول)$/ }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'));

    await page.getByRole('button', { name: 'قائمة الحساب' }).click();
    await page.getByRole('menuitemradio', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
    await context.close();
  });

  test('unknown pages show the Sakan 404 screen', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  });

  test('a missing unit shows "not found" inside the app, with the sidebar and a way back', async ({
    browser,
  }) => {
    const { context, page } = await signedInPage(browser, 'admin');
    const workspace = await findWorkspaceId(page, 'Nile Tower');
    for (const missing of ['maintenance/xyz', 'polls/xyz', 'chat/xyz']) {
      const response = await page.goto(`/workspaces/${workspace}/${missing}`);
      expect(response?.status(), missing).toBe(404);
    }
    const response = await page.goto(`/workspaces/${workspace}/units/xyz/statement`);
    expect(response?.status()).toBe(404);
    await expect(page.getByText('Page not found')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Units' }).first()).toBeVisible();
    await page.getByRole('link', { name: 'Back to the dashboard' }).click();
    await page.waitForURL(new RegExp(`/workspaces/${workspace}$`));
    await context.close();
  });

  test('seeded accounts still sign in with the demo password', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill('mariam.adel@example.com');
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).not.toHaveURL(/\/sign-in/);
  });
});
