import { defineConfig } from 'playwright/test';

export default defineConfig({
  testDir: './tests/studio/e2e',
  testMatch: '**/*.spec.mjs',
  timeout: 30000,
  globalTimeout: 180000,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/baseline.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    channel: process.env.STUDIO_BROWSER_CHANNEL || 'chrome',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }
  ],
  webServer: {
    command: 'node scripts/studio/preview.mjs',
    url: 'http://127.0.0.1:4173/__baseline/health',
    reuseExistingServer: false,
    timeout: 15000
  }
});
