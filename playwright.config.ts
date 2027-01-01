import { defineConfig } from '@playwright/test'

export default defineConfig({
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  outputDir: 'verify-results/traces',
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'verify-results/report' }],
  ],
  testDir: './test',
  testMatch: 'examples.test.ts',
  use: {
    // Shorter than the test timeout, which would close the page before the
    // failure could be described.
    actionTimeout: 10_000,
    browserName: 'chromium',
    navigationTimeout: 10_000,
    trace: 'retain-on-failure',
    // Every bar spans this width, so a pixel is 0.1% progress.
    viewport: { height: 600, width: 1000 },
  },
  // Each worker runs a browser and an example's server.
  workers: 4,
})
