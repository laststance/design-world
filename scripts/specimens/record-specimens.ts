/**
 * Records every variant's specimen: its still (`variants/<entry-id>/<variant-id>.png`, taken at the
 * variant's window size in its still state), the still a phone's stage shows (`<variant-id>.narrow.png`) and its
 * accessibility tree (`<variant-id>.aria.yml`, the text the stage's "Accessibility tree" button shows and the lens test
 * compares with). It also writes the fingerprint of each still's look (`tests/site/still-looks.json`, which the test
 * of the stills compares with). All of them are committed, and written once the last one is taken: each into a folder
 * of the run's own beside its place, then moved over the place, one place after the other ({@link putInPlace} says what
 * a failed run leaves, and how to get a whole set back).
 *
 * Run it with `pnpm specimens:record`, which makes the build first. It serves `dist/` on its own port
 * (`pnpm preview`, in a process group of its own), opens each specimen page in Chromium with reduced motion
 * (so that nothing is caught mid-animation), and stops the server again by the process group's id, also when the
 * script is interrupted. It refuses to start while anything already answers on its port, and records only a server
 * that hands out the file it has put into this checkout's build, so that it never records a server it did not start.
 */
import { chromium } from '@playwright/test'
import type { Browser } from '@playwright/test'

import { accessibilityTreeText } from '../../lib/accessibility-tree.ts'
import { loadCatalog } from '../../lib/catalog.ts'
import {
  BOXED_ELEMENTS,
  fingerprintOf,
  LOOK_PROPERTIES,
  readLook,
  STILL_BROWSER_ARGS,
} from '../../lib/still-styles.ts'

import { ownBuildServer } from './own-build-server.ts'
import {
  NODE_DISK,
  putInPlace,
  recordingJobs,
  recordJobs,
} from './specimen-recording.ts'
import type { Recording, RecordingJob } from './specimen-recording.ts'

/** The port the script serves the build on, apart from the end-to-end suite's 8821 and the walker's 8824. */
const PORT = 8823

/** The mark a specimen page carries once its specimen has painted and settled. */
const READY = 'html[data-specimen-ready]'

/**
 * Records one job: opens the specimen's page in its still state, in the job's window and with the job's pointer (a
 * mouse for a variant's own still, a phone's touch screen for the still of a phone's stage), and takes its picture, its
 * look and its tree.
 *
 * @param browser - The browser.
 * @param origin - Where the script's own server hands out the build.
 * @param job - What to record.
 * @returns The recording.
 * @throws When the specimen never becomes ready.
 */
async function take(
  browser: Browser,
  origin: string,
  job: RecordingJob,
): Promise<Recording> {
  // The still of a phone's stage is taken as a phone, so that its controls have the 44px of a finger, as the live frame's
  const page = await browser.newPage({
    ...job.context,
    reducedMotion: 'reduce',
  })
  await page.goto(`${origin}${job.address}`)
  await page.waitForSelector(READY, { state: 'attached' })
  // The stage frames the specimen inert, so nothing in it has focus: neither does the still
  await page.evaluate(() => {
    // An element that holds focus lets it go, as nothing does in the stage's frame
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  })
  const still = await page.screenshot()
  const look = fingerprintOf(
    await page.evaluate(readLook, {
      properties: LOOK_PROPERTIES,
      boxed: BOXED_ELEMENTS,
    }),
  )
  const tree = accessibilityTreeText(await page.locator('body').ariaSnapshot())
  await page.close()
  console.log(`Recorded ${job.variantId} for ${job.stillPath}`)
  return { still, look, tree }
}

/**
 * Serves the build, records every variant's still and accessibility tree, writes them all, and stops the server.
 *
 * @throws When something already answers on the script's port, the server does not start, or a specimen page never
 * becomes ready; nothing is written then. When the files cannot take their places ({@link putInPlace} says why and
 * what it left where).
 */
async function recordSpecimens(): Promise<void> {
  const projectRoot = process.cwd()
  const jobs = recordingJobs(loadCatalog({ projectRoot }))
  const server = await ownBuildServer({ projectRoot, port: PORT })
  try {
    // Letters drawn in grey, without the coloured edges an LCD setting adds, so the still does not depend on the screen settings
    const browser = await chromium.launch({
      args: [...STILL_BROWSER_ARGS],
    })
    try {
      const files = await recordJobs(jobs, async (job) =>
        take(browser, server.origin, job),
      )
      // Every recording is taken: the files change together
      putInPlace(files, projectRoot, NODE_DISK)
      console.log(`Wrote ${files.map(({ path }) => path).join(', ')}`)
    } finally {
      await browser.close()
    }
  } finally {
    server.leave()
  }
}

recordSpecimens().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
