import { afterAll } from 'vitest';
import { prisma } from '@/server/db';

if (!process.env.DATABASE_URL?.includes('/sakan_test')) {
  throw new Error('Tests must run against the sakan_test database.');
}

afterAll(async () => {
  await prisma.$disconnect();
});
