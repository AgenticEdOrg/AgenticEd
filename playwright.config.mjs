import { defineConfig } from 'playwright/test';
const baseURL = `http://127.0.0.1:${process.env.STUDIO_PREVIEW_PORT || 4173}`;

export default defineConfig({
  testDir: './tests/studio/e2e',
  testMatch: '**/*.spec.mjs',
  timeout: 30000,
  // PROPOSED IL-D12: the merged ConceptLab + InferenceLab suite needs about 4-5 minutes with one worker.
  // Each test keeps its own 30 s limit; this only caps the whole run.
  globalTimeout: 600000,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/baseline.json' }]],
  use: {
    baseURL,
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
    url: baseURL + '/__baseline/health',
    reuseExistingServer: false,
    timeout: 15000
  }
});
