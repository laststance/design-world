/**
 * The mechanical production QA: opens every address of the deployed site's sitemap and every specimen page in
 * Chromium, Firefox and WebKit in four windows, or a deploy's plan of pages in Chromium in a phone's window and a
 * laptop's ({@link QA_SCOPE_BROWSERS}), and fails on an answer that is not 200, horizontal
 * overflow, a console error or a page error. It writes its result as JSON. The 390 px window is opened as a phone and
 * one 768 px window as a tablet, both with a touch screen; the other 768 px window and the 1280 px one are desktop
 * windows with a mouse ({@link contextOptionsOf}), so that 768 px is judged both ways.
 *
 * Run it with `pnpm qa:production` (the whole sitemap, all three engines at once, in one process) or, as the Production
 * QA workflow does, one engine and one share of the plan's addresses at a time (`--engine chromium --shard 2/4 --plan
 * <file>`). The rules it judges by are in `production-qa.ts`; `PR_CYCLE.md` says where it stands in a pull request's
 * life.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

import { chromium, firefox, webkit } from '@playwright/test'
import type { BrowserContext, BrowserType, Page } from '@playwright/test'

import {
  loadCatalog,
  shownDecisions,
  shownEntries,
  shownVariants,
  specimenAddress,
} from '../lib/catalog.ts'
import { readPageOverflow } from '../lib/page-overflow.ts'

import { addressesOf, parseQaPlan, scopeOf } from './production-plan.ts'
import type { QaPlan } from './production-plan.ts'
import {
  askForSitemap,
  contextOptionsOf,
  inParallel,
  judgeSecondLook,
  observationProblems,
  parseQaOptions,
  QA_SCOPE_BROWSERS,
  runVerdict,
  shardOf,
  sitemapReading,
  statusOf,
  unreadablePage,
  windowName,
} from './production-qa.ts'
import type {
  PageObservation,
  QaEngine,
  QaFailure,
  QaOptions,
  QaResult,
} from './production-qa.ts'

/** One window of the production QA. */
type QaWindow = QaResult['windows'][number]

/** The browser of each engine. */
const BROWSERS: Readonly<Record<QaEngine, BrowserType>> = {
  chromium,
  firefox,
  webkit,
}

/** How long a page has to load, in milliseconds. */
const NAVIGATION_TIMEOUT_MS = 45_000

/** How long a specimen has to report that it is ready, in milliseconds. */
const SPECIMEN_READY_TIMEOUT_MS = 30_000

/** How long to wait for the page's own animations to finish before its width is read, in milliseconds. */
const SETTLE_LIMIT_MS = 3000

/** How long the run waits between two looks at the deployed sitemap, in milliseconds. */
const SITEMAP_POLL_MS = 30_000

/**
 * Waits until the page has settled: its own finite animations are over (the site's blocks rise in over their first
 * second, and a block still moving in is no measure of the page's width) and its fonts are in. An animation that never
 * ends does not hold the wait past its limit.
 *
 * It looks again once the animations it waited for are over: a transition that a change starts while the page waits
 * (the stage's frame fades in once its specimen reports, which a heavy specimen does after the page's first second)
 * did not exist when the first look was taken, and a page read in the middle of it is not at rest. A page is at rest
 * when two frames in a row show no finite animation running.
 *
 * @param page - The page.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async (limit) => {
    const deadline = performance.now() + limit
    const left = (): number => Math.max(0, deadline - performance.now())
    // Waits for a promise, but never past the deadline
    const within = async (waited: Promise<unknown>): Promise<void> => {
      await Promise.race([
        waited,
        new Promise((resolve) => {
          setTimeout(resolve, left())
        }),
      ])
    }
    // The animations that end by themselves and have not ended: not an animation that repeats for ever, not one that a
    // scroll drives, and not one that is over and only holds its last frame
    const running = (): Animation[] =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations !== Infinity &&
            animation.timeline === document.timeline &&
            animation.playState !== 'finished',
        )
    // Look, wait for what runs, and look again after two frames, until a look finds nothing or the limit is reached
    while (left() > 0) {
      const first = running()
      // Something runs: wait for it to end, then look again
      if (first.length > 0) {
        await within(
          Promise.allSettled(
            first.map(async (animation) => animation.finished),
          ),
        )
        continue
      }
      // Nothing runs: two frames later nothing may have been started by what the last animations changed
      await within(
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(resolve)
          })
        }),
      )
      // Still nothing: the page is at rest
      if (running().length === 0) {
        break
      }
    }
    await within(document.fonts.ready)
  }, SETTLE_LIMIT_MS)
}

/**
 * Starts collecting each console error and each page error of a page.
 *
 * @param page - The page.
 * @param errors - Where each error's text is put.
 */
function collectErrors(page: Page, errors: string[]): void {
  page.on('console', (message) => {
    // Only an error counts: a warning or a log is no fault of the page
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  page.on('pageerror', (error) => {
    errors.push(String(error))
  })
}

/** A page to open: its path, and whether it is a specimen page (which the catalog says, not its path). */
interface QaTarget {
  readonly address: string
  readonly isSpecimen: boolean
}

/**
 * Waits for a specimen page to say that its specimen is drawn; any other page is left alone.
 *
 * @param page - The page.
 * @param target - The page's path, and whether it is a specimen page.
 * @param errors - Where a specimen that never reports is noted.
 */
async function waitForSpecimen(
  page: Page,
  target: QaTarget,
  errors: string[],
): Promise<void> {
  // Only a specimen page draws a specimen once its script has run, and says so on <html>
  if (target.isSpecimen) {
    await page
      .waitForSelector('html[data-specimen-ready]', {
        state: 'attached',
        timeout: SPECIMEN_READY_TIMEOUT_MS,
      })
      .catch(() => {
        errors.push('The specimen never reported ready.')
      })
  }
}

/**
 * Opens a page and reads what the QA judges: its answer, its overflow and its errors.
 *
 * @param context - The browser window of the engine and the QA's window.
 * @param target - The page's path, and whether it is a specimen page.
 * @param origin - The site.
 * @returns What was read; no answer when the page could not be read at all.
 */
async function observeOnce(
  context: BrowserContext,
  target: QaTarget,
  origin: string,
): Promise<PageObservation> {
  const page = await context.newPage()
  const errors: string[] = []
  collectErrors(page, errors)
  try {
    const response = await page.goto(`${origin}${target.address}`, {
      waitUntil: 'load',
      timeout: NAVIGATION_TIMEOUT_MS,
    })
    await waitForSpecimen(page, target, errors)
    await settle(page)
    const { overflowPx, furthest } = await page.evaluate(readPageOverflow)
    return { status: statusOf(response), overflowPx, furthest, errors }
  } catch (error) {
    return unreadablePage(errors, error)
  } finally {
    await page.close()
  }
}

/**
 * Opens a page and says what is wrong with it. A page that has a problem is opened a second time: a fault that is
 * there again is the page's own, and one that is gone was a moment of the host (a deployment that swapped the page's
 * files while it loaded, a network that dropped one), which the run lists as flaky and does not fail on.
 *
 * @param context - The browser window of the engine and the QA's window.
 * @param target - The page's path, and whether it is a specimen page.
 * @param origin - The site.
 * @returns The problems that stay, and those of a first look that did not come back.
 */
async function observe(
  context: BrowserContext,
  target: QaTarget,
  origin: string,
): Promise<{ problems: string[]; flaky: string[] }> {
  const first = observationProblems(await observeOnce(context, target, origin))
  // A page with nothing wrong is not looked at twice
  if (first.length === 0) {
    return { problems: [], flaky: [] }
  }
  return judgeSecondLook(
    first,
    observationProblems(await observeOnce(context, target, origin), 'second'),
  )
}

/**
 * Says whether a window has the coarse pointer of a touch screen, which the phone's width is opened with: the site draws
 * its links as 44 px targets only under it, and a window without it would read a page as sound that a phone shows wide.
 *
 * @param context - The browser window of the engine and the QA's window.
 * @returns Whether the window's pointer is coarse.
 */
async function hasCoarsePointer(context: BrowserContext): Promise<boolean> {
  const page = await context.newPage()
  try {
    return await page.evaluate(
      () => matchMedia('(any-pointer: coarse)').matches,
    )
  } finally {
    await page.close()
  }
}

/**
 * Opens every address in one engine in each window of the run's scope, a few pages at a time.
 *
 * @param engine - The engine.
 * @param windows - The windows of the run's scope.
 * @param targets - The pages to open.
 * @param options - What the run was asked.
 * @returns The failing pages, the pages that failed once only, and how many pages were opened.
 */
async function runEngine(
  engine: QaEngine,
  windows: readonly QaWindow[],
  targets: readonly QaTarget[],
  options: QaOptions,
): Promise<{ failures: QaFailure[]; flaky: QaFailure[]; checked: number }> {
  const browser = await BROWSERS[engine].launch()
  const failures: QaFailure[] = []
  const flaky: QaFailure[] = []
  let checked = 0
  try {
    // One browser window for each window of the QA, whose pages are opened a few at a time; a touch window is a touch screen
    for (const qaWindow of windows) {
      const { width, pointer } = qaWindow
      const contextOptions = contextOptionsOf(engine, qaWindow)
      const context = await browser.newContext(contextOptions)
      // Touch windows must have a coarse pointer, or the run would pass what only a coarse pointer shows
      if (
        contextOptions.hasTouch === true &&
        !(await hasCoarsePointer(context))
      ) {
        throw new Error(
          `The ${engine} window of ${windowName(qaWindow)} has no coarse pointer: it is no touch screen's.`,
        )
      }
      await inParallel(targets, options.concurrency, async (target) => {
        const seen = await observe(context, target, options.origin)
        const { address } = target
        checked += 1
        // A page with a fault, and a page that had one once, are kept with their engine and window
        if (seen.problems.length > 0) {
          failures.push({
            engine,
            width,
            pointer,
            address,
            problems: seen.problems,
          })
        }
        // A page that failed at its first look only is listed, and fails nothing
        if (seen.flaky.length > 0) {
          flaky.push({ engine, width, pointer, address, problems: seen.flaky })
        }
      })
      await context.close()
      console.log(
        `${engine} ${windowName(qaWindow)}: ${targets.length} addresses opened`,
      )
    }
  } finally {
    await browser.close()
  }
  return { failures, flaky, checked }
}

/**
 * Asks the deployed site for its sitemap until it holds every entry and decision of the commit, or the time is out.
 *
 * @param options - What the run was asked.
 * @param expected - The paths of the commit's entries and decisions.
 * @returns The sitemap's paths, and what is wrong with the deployment.
 */
async function deployedSitemap(
  options: QaOptions,
  expected: readonly string[],
): Promise<{ paths: string[]; problems: string[] }> {
  const deadline = Date.now() + options.waitMinutes * 60_000
  // Ask until the deployment is the commit's, or the time to wait is used up
  for (;;) {
    const reading = sitemapReading(
      await askForSitemap(options.origin),
      expected,
    )
    // A deployment that is the commit's is used at once; any other is read again until the time is out
    if (reading.problems.length === 0 || Date.now() >= deadline) {
      return reading
    }
    await new Promise((resolve) => {
      setTimeout(resolve, SITEMAP_POLL_MS)
    })
  }
}

/**
 * Reads the plan file a run was given.
 *
 * @param file - The plan file's path, or `null` for a run of the whole sitemap.
 * @returns The plan, or `null` when the run was given none.
 * @throws When the file cannot be read or is no plan.
 */
function readPlan(file: string | null): QaPlan | null {
  return file === null ? null : parseQaPlan(readFileSync(file, 'utf8'))
}

/**
 * Runs the QA as the command line asked, writes its result and says what failed.
 *
 * @throws When the options are wrong, or a browser cannot start.
 */
async function main(): Promise<void> {
  const options = parseQaOptions(process.argv.slice(2))
  const plan = readPlan(options.plan)
  const browsers = QA_SCOPE_BROWSERS[scopeOf(plan)]
  const engines = options.engines ?? browsers.engines
  const started = Date.now()
  const catalog = loadCatalog()
  const sitemap = await deployedSitemap(options, [
    ...shownEntries(catalog).map((entry) => entry.address),
    ...shownDecisions(catalog).map((decision) => decision.address),
  ])
  const specimens = new Set<string>(
    shownVariants(catalog).map(({ variant }) => specimenAddress(variant.id)),
  )
  const addresses = shardOf(
    addressesOf(plan, sitemap.paths, [...specimens]),
    options.shard.index,
    options.shard.count,
  )
  const targets = addresses.map((address) => ({
    address,
    isSpecimen: specimens.has(address),
  }))
  const parts = await Promise.all(
    engines.map(async (engine) =>
      runEngine(engine, browsers.windows, targets, options),
    ),
  )
  const result: QaResult = {
    origin: options.origin,
    commit: options.commit,
    shard: options.shard,
    engines: [...engines],
    windows: [...browsers.windows],
    addresses: addresses.length,
    checked: parts.reduce((sum, part) => sum + part.checked, 0),
    seconds: (Date.now() - started) / 1000,
    problems: sitemap.problems,
    failures: parts.flatMap((part) => part.failures),
    flaky: parts.flatMap((part) => part.flaky),
  }
  mkdirSync(dirname(options.out), { recursive: true })
  writeFileSync(options.out, `${JSON.stringify(result, null, 2)}\n`)
  const verdict = runVerdict(result)
  console.log(verdict.text)
  process.exitCode = verdict.isSound ? 0 : 1
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
