import { userInfo } from 'node:os';
import { defineConfig, devices } from '@playwright/test';

/**
 * QA-004 to QA-006: end-to-end tests in a real browser against the built API and website
 * (run `pnpm build` first). Both apps use the default ports and the omooye_e2e database, so
 * stop any local servers before running. `pnpm test:e2e` prepares the database first.
 */
const databaseUrl =
  process.env.E2E_DATABASE_URL ?? `postgresql://${userInfo().username}@localhost:5432/omooye_e2e`;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /public\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'node dist/main.js',
      cwd: '../api',
      url: 'http://localhost:4000/api/v1/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'test',
        PORT: '4000',
        DATABASE_URL: databaseUrl,
        FRONTEND_URL: 'http://localhost:3000',
        SESSION_SECRET: 'e2e-session-secret-at-least-32-characters-long',
        ANALYTICS_HASH_SALT_SECRET: 'e2e-analytics-salt-at-least-32-characters-long',
      },
    },
    {
      command: 'pnpm start',
      cwd: '../web',
      url: 'http://localhost:3000/robots.txt',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
