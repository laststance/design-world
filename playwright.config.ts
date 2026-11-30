import { defineConfig, devices } from '@playwright/test'

/** The port the suite serves the production build (dist/) on, with `blume preview`. */
const PRODUCTION_PORT = 8821

/** The port the suite serves the review build (.blume-review/dist/) on, with Astro's preview server. */
const REVIEW_PORT = 8822

/** Where the production build is served during the suite. */
const PRODUCTION_URL = `http://127.0.0.1:${PRODUCTION_PORT}`

/** Where the review build is served during the suite. */
const REVIEW_URL = `http://127.0.0.1:${REVIEW_PORT}`

// End-to-end tests in Chromium against both builds, which `pnpm test:e2e` makes first: tests/review/ runs on the
// review build (drafts shown), tests/production/ on the production build (drafts left out). Playwright starts both
// servers and stops them itself.
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  forbidOnly: true,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    trace: 'retain-on-failure',
  },
  // The one kind of picture the suite compares is a variant's committed still; only `pnpm specimens:record` writes it.
  updateSnapshots: 'none',
  expect: {
    toHaveScreenshot: {
      pathTemplate: '{testDir}/../../variants/{arg}{ext}',
    },
  },
  projects: [
    {
      name: 'review',
      testDir: './tests/review',
      use: { ...devices['Desktop Chrome'], baseURL: REVIEW_URL },
    },
    {
      name: 'production',
      testDir: './tests/production',
      use: { ...devices['Desktop Chrome'], baseURL: PRODUCTION_URL },
    },
  ],
  webServer: [
    {
      command: `pnpm preview --host 127.0.0.1 --port ${PRODUCTION_PORT}`,
      url: PRODUCTION_URL,
      reuseExistingServer: false,
    },
    {
      // `blume preview` serves dist/ only, so the review build gets Astro's own preview server on its runtime.
      command: `pnpm preview:review --host 127.0.0.1 --port ${REVIEW_PORT}`,
      url: REVIEW_URL,
      reuseExistingServer: false,
    },
  ],
})
