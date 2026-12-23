import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': `${root}src`,
      'server-only': `${root}tests/server-only.ts`,
    },
  },
  test: {
    root,
    include: ['e2e/seed.test.ts'],
    setupFiles: ['./e2e/seed-setup.ts'],
    globals: true,
    environment: 'node',
    env: parse(readFileSync(`${root}.env.test`)),
    testTimeout: 120_000,
  },
});
