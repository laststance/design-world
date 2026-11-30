import { defineConfig, devices } from '@playwright/test'

/** The port the walker serves the review build (.blume-review/dist/) on, apart from the end-to-end suite's. */
const WALK_PORT = 8824

/** Where the review build is served for the walker; `WALK_URL` names a server that is already up (another commit's). */
const WALK_URL = process.env.WALK_URL ?? `http://127.0.0.1:${WALK_PORT}`

// The walker: every sequence of three of a reader's sixteen actions (`WALK_ALL=1`), or a seeded sample of them, in the
// three engines, on the review build. `pnpm walk` makes the build first.
export default defineConfig({
  testDir: './tests/walk',
  outputDir: './test-results/walk',
  forbidOnly: true,
  fullyParallel: true,
  // A walk waits for the page more than it works: as many at a time as the CI runner has cores
  workers: 4,
  reporter: [['list']],
  use: { baseURL: WALK_URL },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  ...(process.env.WALK_URL === undefined && {
    webServer: {
      command: `pnpm preview:review --host 127.0.0.1 --port ${WALK_PORT}`,
      url: WALK_URL,
      reuseExistingServer: false,
    },
  }),
})
