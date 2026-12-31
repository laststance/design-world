import { defineConfig, devices } from '@playwright/test'

import { thisMachineAddress } from './lib/this-machine.ts'

/** The port the walker serves the build (dist/) on, apart from the end-to-end suite's. */
const OWN_PORT = '8824'

/**
 * The port of a server that is already up on this machine, to walk another commit's build: `WALK_PORT=… pnpm exec
 * playwright test --config playwright.walk.config.ts`. A port and no address: the walker never asks the deployed site,
 * which bills each request. `pnpm walk` and `pnpm walk:all` walk the build they have just made, and so clear it.
 */
const OTHER_PORT = process.env.WALK_PORT ?? ''

/** Where the build is served for the walker. */
const WALK_URL = thisMachineAddress(OTHER_PORT || OWN_PORT)

// The walker: every sequence of three of a reader's thirteen actions (`WALK_ALL=1`), or a seeded sample of them, in the
// three engines, on the build. `pnpm walk` makes the build first.
export default defineConfig({
  testDir: './tests/walk',
  outputDir: './test-results/walk',
  forbidOnly: true,
  fullyParallel: true,
  // A walk waits for the page more than it works: as many at a time as the CI runner has cores
  workers: 4,
  reporter: [['list']],
  use: {
    baseURL: WALK_URL,
    // A failed test keeps its trace beside its error context in outputDir, which the Walk job uploads (#721): without
    // them a failure in CI left only its log, and the step a test ran out of time in could not be named (#711)
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  ...(OTHER_PORT === '' && {
    webServer: {
      command: `pnpm preview --host 127.0.0.1 --port ${OWN_PORT}`,
      url: WALK_URL,
      reuseExistingServer: false,
    },
  }),
})
