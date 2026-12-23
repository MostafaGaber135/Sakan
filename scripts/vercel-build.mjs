// The build Vercel runs (the "vercel-build" script). Only a production deployment applies
// migrations; a preview never touches any database schema, whatever DATABASE_URL it is given.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** The commands to run, in order, for a deployment environment (VERCEL_ENV). */
export function buildSteps(vercelEnv) {
  const steps = [['prisma', 'generate']];
  if (vercelEnv === 'production') {
    steps.push(['prisma', 'migrate', 'deploy']);
  }
  steps.push(['next', 'build']);
  return steps;
}

function run([command, ...args]) {
  console.log(`> ${command} ${args.join(' ')}`);
  const result = spawnSync('pnpm', ['exec', command, ...args], { stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const vercelEnv = process.env.VERCEL_ENV;
  if (vercelEnv !== 'production') {
    console.log(`VERCEL_ENV is "${vercelEnv ?? ''}", so migrations are skipped.`);
  }
  for (const step of buildSteps(vercelEnv)) {
    run(step);
  }
}
