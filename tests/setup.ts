import { AsyncLocalStorage } from 'node:async_hooks';
import { afterAll } from 'vitest';
import { prisma } from '@/server/db';

// Next.js installs this in its own server before any request runs; tests that enter its request
// phases (the demo guard reads them) need the same.
globalThis.AsyncLocalStorage ??= AsyncLocalStorage;

if (!process.env.DATABASE_URL?.includes('/sakan_test')) {
  throw new Error('Tests must run against the sakan_test database.');
}

afterAll(async () => {
  await prisma.$disconnect();
});
