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
  // On a developer's machine every core takes a worker; CI keeps Playwright's default, half the cores of its runner.
  // Measured on 16 cores with the suite's 968 tests: 218 to 228 s with half the cores, 157 s with three quarters and
  // 132 to 134 s with all of them. Two or four `--shard` processes side by side took 211 to 383 s and failed tests, so
  // a shard is for CI alone, where each one has a machine of its own (README, "How the run is split").
  workers: process.env.CI === undefined ? '100%' : '50%',
  // One job of CI's matrix runs one part of the suite. The shard reporter deals the tests out to the jobs one by one;
  // Playwright's own ranges would put 3087 s of tests in one job and 2 s in another (README, "How the run is split")
  shard:
    SHARD_CURRENT > 0 && SHARD_TOTAL > 0
      ? { current: SHARD_CURRENT, total: SHARD_TOTAL }
      : null,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['./tests/site/shard-reporter.ts'],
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
