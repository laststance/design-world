/**
 * Records every specimen the review build shows: its still (`variants/<entry-id>/<variant-id>.png`, taken at the
 * variant's window size in its still state), the still a phone's stage shows (`<variant-id>.narrow.png`) and its
 * accessibility tree (`<variant-id>.aria.yml`, the text the stage's
 * "Accessibility tree" button shows and the lens test compares with). It also writes the fingerprint of each still's
 * look (`tests/review/still-looks.json`, which the test of the stills compares with). All of them are committed.
 *
 * Run it with `pnpm specimens:record`, which makes the review build first. It serves `.blume-review/` on its own port
 * (`pnpm preview:review`, in a process group of its own), opens each specimen page in Chromium with reduced motion
 * (so that nothing is caught mid-animation), and stops the server again by the process group's id, also when the
 * script is interrupted. It refuses to start while anything already answers on its port, so that it never records a
 * server it did not start.
 */
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { chromium } from '@playwright/test'

import { accessibilityTreeText } from '../lib/accessibility-tree.ts'
import { loadCatalog } from '../lib/catalog.ts'
import {
  fingerprintOf,
  LOOK_PROPERTIES,
  readLook,
} from '../lib/still-styles.ts'

import {
  assertNothingAnswers,
  recordingJobs,
  stopServerOnSignal,
} from './specimen-recording.ts'

/** The port the script serves the review build on, apart from the end-to-end suite's 8821 and 8822. */
const PORT = 8823

/** Where the script serves the review build. */
const ORIGIN = `http://127.0.0.1:${PORT}`

/** How long the script waits for the preview server to answer. */
const SERVER_START_TIMEOUT_MS = 30_000

/** How long the script waits between two tries to reach the server. */
const SERVER_POLL_INTERVAL_MS = 250

/** Where the fingerprints of the stills' looks go, which the test of the stills compares. */
const LOOKS_FILE = 'tests/review/still-looks.json'

/** The mark a specimen page carries once its specimen has painted and settled. */
const READY = 'html[data-specimen-ready]'

/**
 * Waits until the preview server answers, so that the first specimen page does not fail to load.
 *
 * @param origin - The server's address.
 * @param timeoutMs - How long to wait at most.
 * @throws When the server has not answered in time.
 */
async function waitForServer(origin: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs
  // Ask until the server answers or the time is up
  while (Date.now() < deadline) {
    const isUp = await fetch(origin).then(
      (response) => response.ok,
      () => false,
    )
    if (isUp) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, SERVER_POLL_INTERVAL_MS))
  }
  throw new Error(`The review build did not answer at ${origin} in time.`)
}

/**
 * Serves the review build, records every shown variant's still and accessibility tree, and stops the server.
 *
 * @throws When something already answers on the script's port, the server does not start, or a specimen page never
 * becomes ready.
 */
async function recordSpecimens(): Promise<void> {
  const projectRoot = process.cwd()
  const jobs = recordingJobs(
    loadCatalog({
      projectRoot,
      environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
    }),
  )
  await assertNothingAnswers(ORIGIN, fetch)
  // The server's own process group, so that stopping the group stops pnpm and the preview server it starts
  const server = spawn(
    'pnpm',
    ['preview:review', '--host', '127.0.0.1', '--port', String(PORT)],
    { cwd: projectRoot, detached: true, stdio: 'ignore' },
  )
  const stopServer = (): void => {
    // A negative id names the process group the server leads
    if (server.pid !== undefined) {
      process.kill(-server.pid, 'SIGTERM')
    }
  }
  stopServerOnSignal({
    runner: process,
    stop: stopServer,
    exit: (code) => process.exit(code),
  })
  try {
    await waitForServer(ORIGIN, SERVER_START_TIMEOUT_MS)
    const browser = await chromium.launch()
    try {
      /** The fingerprint of each still's look, by the still's path. */
      const looks: Record<string, string> = {}
      // One page per specimen, at its own window size
      for (const job of jobs) {
        const page = await browser.newPage({
          viewport: { width: job.window.widthPx, height: job.window.heightPx },
          reducedMotion: 'reduce',
        })
        await page.goto(`${ORIGIN}${job.address}`)
        await page.waitForSelector(READY, { state: 'attached' })
        // The stage frames the specimen inert, so nothing in it has focus: neither does the still
        await page.evaluate(() => {
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur()
          }
        })
        await page.screenshot({ path: join(projectRoot, job.stillPath) })
        looks[job.stillPath] = fingerprintOf(
          await page.evaluate(readLook, LOOK_PROPERTIES),
        )
        // The tree is recorded once, with the still at the variant's own window
        if (job.treePath !== null) {
          writeFileSync(
            join(projectRoot, job.treePath),
            accessibilityTreeText(await page.locator('body').ariaSnapshot()),
          )
        }
        await page.close()
        console.log(
          `Recorded ${job.variantId}: ${[job.stillPath, job.treePath ?? []].flat().join(', ')}`,
        )
      }
      writeFileSync(
        join(projectRoot, LOOKS_FILE),
        `${JSON.stringify(looks, null, 2)}\n`,
      )
    } finally {
      await browser.close()
    }
  } finally {
    stopServer()
  }
}

recordSpecimens().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
