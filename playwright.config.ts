import { defineConfig, devices } from '@playwright/test'

/** The port the suite serves the build (dist/) on, with `blume preview`. */
const SITE_PORT = 8821

/** Where the suite's own server answers. */
const SITE_URL = `http://127.0.0.1:${SITE_PORT}`

// End-to-end tests in Chromium against the one build, which `pnpm test:e2e` makes first: what is written is published,
// so the build the tests read is the site as it is deployed. Playwright starts the server and stops it itself.
export default defineConfig({
  testDir: './tests/site',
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
      name: 'site',
      use: { ...devices['Desktop Chrome'], baseURL: SITE_URL },
    },
  ],
  webServer: {
    command: `pnpm preview --host 127.0.0.1 --port ${SITE_PORT}`,
    url: SITE_URL,
    reuseExistingServer: false,
  },
})
