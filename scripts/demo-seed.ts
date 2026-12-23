/**
 * Writes or refreshes the public demo: the Arabic and the English demo workspaces.
 *
 *   pnpm exec dotenv run -f .env -- pnpm demo:seed
 *
 * It prints the database name (and nothing else from the connection string) and writes nothing
 * until that name is typed back, or passed as --confirm=<name> for a script that already checked.
 * Safe to run again: it only touches the two demo workspaces and their demo accounts, adds no ledger
 * entry twice and never changes or deletes one, and stops with an error if a real account uses a demo
 * ID or email. A database that already has the Arabic demo simply gains the English one.
 */
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

function databaseName(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, '')) || null;
  } catch {
    return null;
  }
}

async function confirmedName(expected: string) {
  const flag = process.argv.find((arg) => arg.startsWith('--confirm='));
  if (flag) {
    return flag.slice('--confirm='.length);
  }
  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    return (
      await prompt.question(`Type "${expected}" to write the demo workspaces into it: `)
    ).trim();
  } finally {
    prompt.close();
  }
}

async function main() {
  const url = process.env.DATABASE_URL;
  const name = url ? databaseName(url) : null;
  if (!name) {
    console.error(
      'DATABASE_URL is not set. Run it as: pnpm exec dotenv run -f .env -- pnpm demo:seed',
    );
    return 1;
  }

  console.log(`Database: ${name}`);
  console.log(
    'This writes only the two demo workspaces (Arabic and English) and their demo accounts.',
  );
  if ((await confirmedName(name)) !== name) {
    console.log('The name did not match. Nothing was written.');
    return 1;
  }

  // Loaded only after the answer, so nothing connects to the database before it.
  const { refreshDemo, DemoConflictError } = await import('../src/server/demo/refresh');
  const { prisma } = await import('../src/server/db');
  try {
    const result = await refreshDemo({ create: true, force: true });
    console.log(result === 'busy' ? 'Another refresh is running; try again in a minute.' : 'Done.');
    return result === 'busy' ? 1 : 0;
  } catch (error) {
    if (error instanceof DemoConflictError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
