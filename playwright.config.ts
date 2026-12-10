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

/**
 * Says how many workers a run of the suite starts: the number a job of CI names in `E2E_WORKERS`, else every core on a
 * developer's machine and half the cores in CI.
 *
 * It exists because the jobs of one workflow differ: the Chromium jobs of `.github/workflows/e2e.yml` name 4 workers,
 * the jobs of the other four projects name none, and all five run the same steps. Read once, when Playwright loads this
 * configuration, by `workers` below, and by the guard test in `ci-workflows.test.ts`.
 *
 * @param environment - The process's environment: `CI` and `E2E_WORKERS` are read.
 * @returns A number of workers or a share of the cores, as Playwright's `workers` takes it.
 *
 * @example
 * ```ts
 * workersOf({ CI: 'true', E2E_WORKERS: '4' }) // => '4'
 * workersOf({ CI: 'true' }) // => '50%'
 * workersOf({}) // => '100%'
 * ```
 */
export function workersOf(environment: NodeJS.ProcessEnv): string {
  // A job that names its number of workers gets it
  if (environment.E2E_WORKERS !== undefined) {
    return environment.E2E_WORKERS
  }
  return environment.CI === undefined ? '100%' : '50%'
}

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
  // On a developer's machine every core takes a worker. Measured on 16 cores with the 968 tests of `chromium`: 218 to
  // 228 s with half the cores, 157 s with three quarters and 134 s with all of them. Two or four `--shard` processes
  // side by side took 211 to 383 s and failed tests, so a slice of the run is for CI alone, where each one has a machine
  // of its own (README, "How the run is split").
  // CI ran half the cores, a share nobody had measured against more: 2 workers on a runner of 4 cores, which stood 54
  // to 66 % idle. A job of the Chromium project runs 4 workers (`E2E_WORKERS` of `e2e.yml`), one for each core and no
  // more: Playwright's guide to CI says more workers than cores cause "unnecessary timeouts and failures". Measured on
  // 4 parts of 36 of the Chromium project, each twice under each setting (run 48485986899, issue #621): 4 workers took
  // 0.57 to 0.64 of the time of 2 (375 to 528 s against 670 to 843 s), 3 workers 0.68 to 0.78; one test failed in the 8
  // runs of 4 workers, as one did in the 8 of 2 workers with no trace. The jobs of the other four projects keep half the
  // cores until they are measured (#624).
  workers: workersOf(process.env),
  // One job of CI's matrix runs one part of the suite. The shard reporter deals the tests out to the jobs one by one;
  // Playwright's own ranges would put 3087 s of tests in one job and 2 s in another (README, "How the run is split")
  shard:
    SHARD_CURRENT > 0 && SHARD_TOTAL > 0
      ? { current: SHARD_CURRENT, total: SHARD_TOTAL }
      : null,
  // CI writes a blob report for each job and merges the blobs into one HTML report (`.github/workflows/e2e.yml`)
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
