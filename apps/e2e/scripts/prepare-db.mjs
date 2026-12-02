#!/usr/bin/env node
/**
 * Recreates the e2e database, applies migrations, seeds the catalogue and sample cars,
 * publishes one car with photos and creates the test admin. Runs before Playwright starts
 * the apps, so they never see a half-built database.
 */
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const databaseUrl =
  process.env.E2E_DATABASE_URL ?? `postgresql://${userInfo().username}@localhost:5432/omooye_e2e`;
const url = new URL(databaseUrl);
const name = url.pathname.slice(1);
if (!/^omooye_e2e\w*$/.test(name)) {
  throw new Error(`Refusing to reset "${name}": the e2e database must be named omooye_e2e…`);
}
const maintenance = new URL(databaseUrl);
maintenance.pathname = '/postgres';

const run = (cmd, args, env = {}) =>
  execFileSync(cmd, args, {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, ...env },
  });

run('psql', [maintenance.href, '-q', '-c', `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`]);
run('psql', [maintenance.href, '-q', '-c', `CREATE DATABASE ${name}`]);
const api = { DATABASE_URL: databaseUrl, NODE_ENV: 'test' };
run('pnpm', ['--filter', '@omooye/api', 'exec', 'prisma', 'migrate', 'deploy'], api);
run('pnpm', ['--filter', '@omooye/api', 'exec', 'prisma', 'db', 'seed'], api);
run('psql', [
  databaseUrl,
  '-q',
  '-v',
  'ON_ERROR_STOP=1',
  '-f',
  'apps/api/prisma/fixtures/page-weight.sql',
]);
// Same values as ADMIN in fixtures.ts.
run(
  'pnpm',
  [
    '--filter',
    '@omooye/api',
    'admin:create',
    '--email',
    'e2e-admin@omooye.test',
    '--name',
    'E2E Admin',
  ],
  {
    ...api,
    ADMIN_PASSWORD: 'e2e only: correct horse battery staple',
  },
);
// The website caches API answers for 60 seconds on disk; answers from another database
// (a local dev run, for example) would show cars that don't exist here.
rmSync(new URL('../../web/.next/cache/fetch-cache', import.meta.url), {
  recursive: true,
  force: true,
});
console.log(`Prepared ${name}`);
