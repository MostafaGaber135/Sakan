import { defineConfig } from '@playwright/test';

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3100';

// The specs read English labels; Arabic is the app default, so pin English unless a test opts out.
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
