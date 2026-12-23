// The e2e seed empties every table before it inserts its fixtures, so it may only ever run on the
// test database, or on the throwaway Postgres service a CI job starts on its own machine.

const TEST_DATABASE = 'sakan_test';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Why the seed must not run on this database, or null when it may. */
export function seedDatabaseProblem(
  databaseUrl: string | undefined,
  ci: string | undefined,
): string | null {
  if (!databaseUrl) return 'DATABASE_URL is not set.';

  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    return 'DATABASE_URL is not a valid URL.';
  }
  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    return 'DATABASE_URL is not a Postgres URL.';
  }

  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (database === TEST_DATABASE) return null;
  if (ci === 'true' && LOCAL_HOSTS.has(url.hostname)) return null;

  return `The e2e seed runs only on the ${TEST_DATABASE} database or a temporary CI database.`;
}

export function assertSeedDatabase(env: Record<string, string | undefined> = process.env): void {
  const problem = seedDatabaseProblem(env.DATABASE_URL, env.CI);
  if (problem) throw new Error(`Refusing to seed: ${problem}`);
}
