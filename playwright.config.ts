import { defineConfig, devices } from '@playwright/test'

/** The port the suite serves the build (dist/) on, with `blume preview`. */
const SITE_PORT = 8821

/** Where the suite's own server answers. */
const SITE_URL = `http://127.0.0.1:${SITE_PORT}`

/** The part of the suite a run takes, as CI's matrix names it (`E2E_SHARD=2/4`); a run without it takes the whole. */
const [SHARD_CURRENT = 0, SHARD_TOTAL = 0] = (process.env.E2E_SHARD ?? '')
  .split('/')
  .map(Number)

// End-to-end tests in Chromium against the one build, which `pnpm test:e2e` makes first: what is written is published,
// so the build the tests read is the site as it is deployed. Playwright starts the server and stops it itself.
export default defineConfig({
  testDir: './tests/site',
  outputDir: './test-results',
  forbidOnly: true,
  // The tests of one file run side by side, so a shard is a share of the tests, not of the files
  fullyParallel: true,
  // One job of CI's matrix runs one part of the suite
  shard:
    SHARD_CURRENT > 0 && SHARD_TOTAL > 0
      ? { current: SHARD_CURRENT, total: SHARD_TOTAL }
      : null,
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
