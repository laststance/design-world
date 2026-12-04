import { defineConfig, devices } from '@playwright/test'

/** The port the suite serves the build (dist/) on, with `blume preview`. */
const SITE_PORT = 8821

/**
 * The specs that only Chromium can run, each with its reason: the other four projects leave them out (`testIgnore`),
 * and the guard test in `ci-workflows.test.ts` holds this list, so no spec leaves a project without a visible change.
 *
 * Read below by the projects' definitions, and by the guard test.
 *
 * @example
 * ```ts
 * CHROMIUM_ONLY_SPECS.map(({ spec }) => spec) // => ['stills.spec.ts', 'touch-laptop.spec.ts']
 * ```
 */
export const CHROMIUM_ONLY_SPECS: readonly {
  readonly spec: string
  readonly reason: string
}[] = [
  {
    spec: 'stills.spec.ts',
    reason:
      "the committed looks (still-looks.json) and PNG stills are recorded with Chromium's engine and its flags",
  },
  {
    spec: 'touch-laptop.spec.ts',
    reason:
      'it launches Chromium with Blink settings that give a fine and a coarse pointer at once',
  },
]

/** The globs of {@link CHROMIUM_ONLY_SPECS}, as the other four projects name them in `testIgnore`. */
const CHROMIUM_ONLY_FILES = CHROMIUM_ONLY_SPECS.map(({ spec }) => `**/${spec}`)

/** Where the suite's own server answers. */
const SITE_URL = `http://127.0.0.1:${SITE_PORT}`

// End-to-end tests in five projects against the one build, which `pnpm test:e2e` makes first: Chrome (`chromium`),
// Firefox (`firefox`), Safari (`webkit`), an iPhone (`iphone`) and an iPad (`ipad`). What is written is published, so the
// build the tests read is the site as it is deployed. Playwright starts the server and stops it itself. The files of a
// project's run are `pnpm exec playwright test --project=<name>`; CI runs each project in shards (`.github/workflows/e2e.yml`).
export default defineConfig({
  testDir: './tests/site',
  outputDir: './test-results',
  forbidOnly: true,
  // Every test of a file runs on a worker of its own, so that the five projects share the machine's cores
  fullyParallel: true,
  // On a developer's machine every core takes a worker; CI keeps Playwright's default, half the cores of its runner.
  // Measured on 16 cores with the 968 tests of `chromium`: 218 to 228 s with half the cores, 157 s with three quarters
  // and 134 s with all of them. Two or four `--shard` processes side by side took 211 to 383 s and failed tests, so a
  // shard is for CI alone, where each one has a machine of its own (README, "How the run is split").
  workers: process.env.CI === undefined ? '100%' : '50%',
  // CI passes `--reporter=blob` for each shard and merges the blobs into one HTML report (`.github/workflows/e2e.yml`)
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: SITE_URL,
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
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        permissions: ['clipboard-read', 'clipboard-write'],
      },
    },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        // Firefox has no clipboard permission: these two settings let a page read what it wrote
        launchOptions: {
          firefoxUserPrefs: {
            'dom.events.asyncClipboard.readText': true,
            'dom.events.testing.asyncClipboard': true,
          },
        },
      },
      testIgnore: CHROMIUM_ONLY_FILES,
    },
    {
      name: 'webkit',
      use: {
        ...devices['Desktop Safari'],
        // WebKit has clipboard-read only: a page may always write
        permissions: ['clipboard-read'],
      },
      testIgnore: CHROMIUM_ONLY_FILES,
    },
    {
      name: 'iphone',
      use: {
        ...devices['iPhone 15'],
        // WebKit has clipboard-read only: a page may always write
        permissions: ['clipboard-read'],
      },
      testIgnore: CHROMIUM_ONLY_FILES,
    },
    {
      name: 'ipad',
      use: {
        ...devices['iPad Pro 11'],
        // WebKit has clipboard-read only: a page may always write
        permissions: ['clipboard-read'],
      },
      testIgnore: CHROMIUM_ONLY_FILES,
    },
  ],
  webServer: {
    command: `pnpm preview --host 127.0.0.1 --port ${SITE_PORT}`,
    url: SITE_URL,
    reuseExistingServer: false,
  },
})
