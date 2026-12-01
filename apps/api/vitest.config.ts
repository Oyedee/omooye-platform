import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC keeps decorator metadata, which NestJS dependency injection needs.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    environment: 'node',
    // End-to-end files share one test database, so they run one at a time.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/omooye_test',
      SESSION_SECRET: 'test-session-secret-at-least-32-characters',
      ANALYTICS_HASH_SALT_SECRET: 'test-analytics-salt-at-least-32-characters',
    },
  },
});
