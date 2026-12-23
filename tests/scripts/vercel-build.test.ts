import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSteps } from '../../scripts/vercel-build.mjs';

const MIGRATE = ['prisma', 'migrate', 'deploy'];

describe('vercel-build', () => {
  it('applies migrations on a production deployment', () => {
    expect(buildSteps('production')).toEqual([['prisma', 'generate'], MIGRATE, ['next', 'build']]);
  });

  it.each(['preview', 'development', '', undefined, 'Production', 'production '])(
    'never migrates when VERCEL_ENV is %j',
    (vercelEnv) => {
      const steps = buildSteps(vercelEnv) as string[][];
      expect(steps).not.toContainEqual(MIGRATE);
      expect(steps.at(-1)).toEqual(['next', 'build']);
    },
  );

  it('is what Vercel runs, with no other path to a migration', () => {
    const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts as Record<
      string,
      string
    >;
    expect(scripts['vercel-build']).toBe('node scripts/vercel-build.mjs');
    expect(scripts.build).not.toContain('migrate');
    expect(scripts.postinstall ?? '').not.toContain('migrate');
  });
});
