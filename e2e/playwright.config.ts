import { defineConfig } from '@playwright/test';

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3100';

// Tests read English labels, so use English unless a test says otherwise.
export const ENGLISH = {
  cookies: [
    {
      name: 'sakan-locale',
      value: 'en',
      domain: new URL(BASE_URL).hostname,
      path: '/',
      expires: -1,
      httpOnly: false,
      secure: false,
      sameSite: 'Lax' as const,
    },
  ],
  origins: [],
};

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts/,
  globalSetup: './global-setup.ts',
  // A second try in CI for timing under load; sign-ins are reused, so it costs little.
  retries: process.env.CI ? 1 : 0,
  outputDir: '../test-results',
  timeout: 180_000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    colorScheme: 'light',
    storageState: ENGLISH,
  },
});
