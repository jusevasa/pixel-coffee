import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.e2e\.ts/,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    browserName: 'chromium',
    locale: 'es-CO',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'iphone-se',
      use: { viewport: { width: 375, height: 667 } },
    },
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 800 } },
      grepInvert: /never overflows on iPhone SE/,
    },
  ],
});
