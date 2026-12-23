import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assertSeedDatabase, seedDatabaseProblem } from '../../e2e/database-guard';

const url = (host: string, database: string) =>
  `postgresql://user:pw@${host}:5432/${database}?sslmode=require`;

describe('e2e seed database guard', () => {
  it('allows the sakan_test database on any host', () => {
    expect(seedDatabaseProblem(url('db.example.net', 'sakan_test'), undefined)).toBeNull();
    expect(seedDatabaseProblem(url('localhost', 'sakan_test'), undefined)).toBeNull();
  });

  it('allows a temporary database on the CI machine itself', () => {
    expect(seedDatabaseProblem(url('localhost', 'ci_db'), 'true')).toBeNull();
    expect(seedDatabaseProblem(url('127.0.0.1', 'ci_db'), 'true')).toBeNull();
  });

  it.each(['neondb', 'sakan_dev', 'sakan_prod', 'sakan_test_old', 'postgres'])(
    'refuses the %s database',
    (database) => {
      expect(seedDatabaseProblem(url('db.example.net', database), undefined)).not.toBeNull();
      expect(seedDatabaseProblem(url('localhost', database), undefined)).not.toBeNull();
    },
  );

  it('refuses a remote database even in CI', () => {
    expect(seedDatabaseProblem(url('db.example.net', 'neondb'), 'true')).not.toBeNull();
  });

  it('is not fooled by sakan_test elsewhere in the URL', () => {
    expect(
      seedDatabaseProblem('postgresql://sakan_test:pw@db.example.net/neondb', undefined),
    ).not.toBeNull();
    expect(
      seedDatabaseProblem('postgresql://u:pw@db.example.net/neondb?app=/sakan_test', undefined),
    ).not.toBeNull();
    expect(
      seedDatabaseProblem('postgresql://u:pw@sakan_test.example.net/neondb', 'true'),
    ).not.toBeNull();
  });

  it('refuses a missing or broken URL', () => {
    expect(seedDatabaseProblem(undefined, undefined)).not.toBeNull();
    expect(seedDatabaseProblem('', undefined)).not.toBeNull();
    expect(seedDatabaseProblem('not a url', undefined)).not.toBeNull();
    expect(seedDatabaseProblem('mysql://u:pw@localhost/sakan_test', undefined)).not.toBeNull();
  });

  it('throws before seeding when the database is refused', () => {
    expect(() => assertSeedDatabase({ DATABASE_URL: url('db.example.net', 'neondb') })).toThrow(
      /Refusing to seed/,
    );
    expect(() =>
      assertSeedDatabase({ DATABASE_URL: url('localhost', 'sakan_test') }),
    ).not.toThrow();
  });

  it('runs before the seed and inside it', () => {
    const config = readFileSync('e2e/vitest.seed.config.mts', 'utf8');
    expect(config).toMatch(/setupFiles:\s*\[[^\]]*seed-setup\.ts/);
    const seed = readFileSync('e2e/seed.test.ts', 'utf8');
    expect(seed).toContain('assertSeedDatabase()');
  });
});
