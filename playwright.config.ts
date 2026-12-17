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
 * CHROMIUM_ONLY_SPECS.map(({ spec }) => spec) // => ['stills.spec.ts', 'touch-laptop.spec.ts', 'lens.spec.ts', 'touch-tablet.spec.ts']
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
  {
    spec: 'lens.spec.ts',
    reason:
      "the committed accessibility trees (.aria.yml) are recorded with Chromium, and WebKit's tree of a dialog also holds the focus guards that Base UI makes buttons for VoiceOver",
  },
  {
    spec: 'touch-tablet.spec.ts',
    reason:
      'it launches Chromium with Blink settings that make the one pointer coarse, an argument WebKit stops at',
  },
]

/** The globs of {@link CHROMIUM_ONLY_SPECS}, as the other four projects name them in `testIgnore`. */
const CHROMIUM_ONLY_FILES = CHROMIUM_ONLY_SPECS.map(({ spec }) => `**/${spec}`)

/**
 * Leaves out of Firefox the tests tagged `@chromium` (WebKit, the iPhone and the iPad leave them out too, below): such a test
 * drives the browser through Chromium's
 * DevTools protocol (the browser's default letter size, a slower processor, native touch scrolling) or Blink launch flags, which the others lack.
 * The guard test in `ci-workflows.test.ts` holds every tagged test by its file.
 */
const NEEDS_CHROMIUM = /@chromium/u

/**
 * Leaves out of Chromium, WebKit, the iPhone and the iPad the tests tagged `@firefox`: such a test starts the
 * project's own browser anew with a preference of Firefox's (`playwright[browserName].launch({ firefoxUserPrefs })`),
 * which only Firefox reads. A test never starts a browser by name: each project's job installs its own browser alone,
 * and `browser-launch-tags.test.ts` holds that.
 */
const NEEDS_FIREFOX = /@firefox/u

/** Leaves out of WebKit the tests tagged `@chromium` or `@firefox`: the two others' own. */
const NEEDS_ANOTHER_BROWSER = /@chromium|@firefox/u

/**
 * Leaves out of the iPhone and the iPad the tests tagged `@chromium`, `@firefox` or `@desktop`. A test tagged `@desktop`
 * is of the layout for a mouse and a keyboard in a desktop's window; a device with a touch screen gets the touch layout
 * in that window too, which `touch.spec.ts` and `touch-tablet.spec.ts` hold.
 */
const NEEDS_ANOTHER_BROWSER_OR_A_DESKTOP = /@chromium|@firefox|@desktop/u

/** Where the suite's own server answers. */
const SITE_URL = `http://127.0.0.1:${SITE_PORT}`

/** The part of the suite a run takes, as CI's matrix names it (`E2E_SHARD=2/4`); a run without it takes the whole. */
const [SHARD_CURRENT = 0, SHARD_TOTAL = 0] = (process.env.E2E_SHARD ?? '')
  .split('/')
  .map(Number)

// End-to-end tests in five projects against the one build, which `pnpm test:e2e` makes first: Chrome (`chromium`),
// Firefox (`firefox`), Safari (`webkit`), an iPhone (`iphone`) and an iPad (`ipad`). What is written is published, so the
// build the tests read is the site as it is deployed. Playwright starts the server and stops it itself. The files of a
// project's run are `pnpm exec playwright test --project=<name>`; CI runs each project in jobs of under 20 minutes, each the tests it is dealt (`.github/workflows/e2e.yml`).
export default defineConfig({
  testDir: './tests/site',
  outputDir: './test-results',
  forbidOnly: true,
  // Every test of a file runs on a worker of its own, so that the five projects share the machine's cores
  fullyParallel: true,
  // On a developer's machine three quarters of the cores take a worker: 12 on the release Mac, an M4 Max of 12
  // performance cores and 4 efficiency cores. Every core was the setting while the suite was Chromium's speed alone (the
  // 968 tests of `chromium`: 218 to 228 s with half the cores, 157 s with three quarters, 134 s with all of them). With
  // the five projects every core stretched the heavy tests past their own limits, not the run's length (#1110, measured
  // on that Mac on 2026-12-17 with other runs beside it, load average 46 to 59, three settings each):
  //   - the search dialog's spec in Firefox: 16 workers 183 s, 19 tests red, the slowest 37.4 s of its 30 s; 12 workers
  //     65 s, the slowest 11.6 s; 8 workers 72 s, the slowest 9.1 s;
  //   - the entry layout's sweep as an iPhone: 16 workers 78 s, the slowest 27.2 s of 30 and 32 passes over two thirds
  //     of it; 12 workers 39 s, the slowest 10.7 s; 8 workers 32 s, the slowest 5.9 s;
  //   - the top bar's sweep of `shell.spec.ts` as an iPhone: 48, 48 and 66 s, the slowest 18.7, 12.7 and 10.1 s of 30;
  //   - the curly marks' sweep in Firefox: 82, 89 and 171 s (a load of 113 beside the last), the slowest 23.2, 18.9 and
  //     35.8 s of 50.
  // Sixteen Firefox browsers that build the search index at once take 3.3 to 4.8 s each, twelve 1.0 to 1.3 s, one 0.8 to
  // 1.0 s: the cores past the performance cores add no speed and stretch every test. Two or four `--shard` processes
  // side by side took 211 to 383 s and failed tests, so a slice of the run is for CI alone, where each one has a machine
  // of its own (README, "How the run is split").
  // CI runs half the cores, 2 workers on a runner of 4 cores, which stood 54 to 66 % idle. A job names its number in
  // `E2E_WORKERS` (`e2e.yml`: the Chromium jobs name 2). Measured on 4 parts of 36 of the Chromium project, each twice
  // under each setting (run 48485986899, issue #621): 3 workers took 0.68 to 0.78 of the time of 2 and 4 workers, one
  // for each core, 0.57 to 0.64. But more workers stretch a test's own time 1.7 to 2.7 times: in whole runs of the
  // project, 4 workers failed six tests on their own time limits and wall-clock windows (three runs) and 3 workers
  // failed one of them (one run), so the jobs stay at 2, and #624 measures the step up again once those tests hold
  // under load (#637). Playwright's guide to CI says more workers than cores cause "unnecessary timeouts and failures".
  // A number of workers is a number here: Playwright takes a string only as a share of the cores ('50%'), and stops on
  // '2' with "config.workers must be a number or percentage".
  workers:
    process.env.E2E_WORKERS === undefined
      ? process.env.CI === undefined
        ? '75%'
        : '50%'
      : Number(process.env.E2E_WORKERS),
  // One job of CI's matrix runs one part of the suite. The shard reporter deals the tests out to the jobs one by one;
  // Playwright's own ranges would put 3087 s of tests in one job and 2 s in another (README, "How the run is split")
  shard:
    SHARD_CURRENT > 0 && SHARD_TOTAL > 0
      ? { current: SHARD_CURRENT, total: SHARD_TOTAL }
      : null,
  // CI writes a blob report for each job and merges each project's blobs into an HTML report of its own
  // (`.github/workflows/e2e.yml`)
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['./tests/site/shard-reporter.ts'],
    ...(process.env.CI === undefined ? [] : [['blob'] satisfies [string]]),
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
        // Playwright hides scrollbars in headless Chromium (`--hide-scrollbars`) while Blink still reserves a 15px classic
        // gutter on Linux for `:root { scrollbar-gutter: stable }`, leaving `scrollWidth` 15px under `clientWidth`.
        // Bare `OverlayScrollbar` defaults to `mode/device` in Chromium 159 (following headless Linux's classic setting),
        // and passing `--enable-features` replaces Playwright's default switch, so both Playwright's defaults and
        // `OverlayScrollbar:mode/overlay` are listed together while `theme.css` keeps `scrollbar-gutter: stable`.
        launchOptions: {
          args: [
            '--enable-features=CDPScreenshotNewSurface,SkipListAccountsWithoutGaiaCookies,OverlayScrollbar:mode/overlay',
          ],
        },
      },
      grepInvert: NEEDS_FIREFOX,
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
      grepInvert: NEEDS_CHROMIUM,
    },
    {
      name: 'webkit',
      use: {
        ...devices['Desktop Safari'],
        // WebKit has clipboard-read only: a page may always write
        permissions: ['clipboard-read'],
      },
      testIgnore: CHROMIUM_ONLY_FILES,
      grepInvert: NEEDS_ANOTHER_BROWSER,
    },
    {
      name: 'iphone',
      use: {
        ...devices['iPhone 15'],
        // WebKit has clipboard-read only: a page may always write
        permissions: ['clipboard-read'],
      },
      testIgnore: CHROMIUM_ONLY_FILES,
      grepInvert: NEEDS_ANOTHER_BROWSER_OR_A_DESKTOP,
    },
    {
      name: 'ipad',
      use: {
        ...devices['iPad Pro 11'],
        // WebKit has clipboard-read only: a page may always write
        permissions: ['clipboard-read'],
      },
      testIgnore: CHROMIUM_ONLY_FILES,
      grepInvert: NEEDS_ANOTHER_BROWSER_OR_A_DESKTOP,
    },
  ],
  webServer: {
    command: `pnpm preview --host 127.0.0.1 --port ${SITE_PORT}`,
    url: SITE_URL,
    reuseExistingServer: false,
  },
})
