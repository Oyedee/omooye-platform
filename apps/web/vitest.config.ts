import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// QA-003: unit and component tests for the website. Browser flows live in e2e/ (Playwright).
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    env: {
      NEXT_PUBLIC_API_URL: 'http://api.test/api/v1',
      NEXT_PUBLIC_SITE_URL: 'https://www.omooye.test',
    },
  },
});
