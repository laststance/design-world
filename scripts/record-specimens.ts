/**
 * Records every specimen the review build shows: its still (`variants/<entry-id>/<variant-id>.png`, taken at the
 * variant's window size in its still state), the still a phone's stage shows (`<variant-id>.narrow.png`) and its
 * accessibility tree (`<variant-id>.aria.yml`, the text the stage's "Accessibility tree" button shows and the lens test
 * compares with). It also writes the fingerprint of each still's look (`tests/review/still-looks.json`, which the test
 * of the stills compares with). All of them are committed, and written once the last one is taken: each into a folder
 * of the run's own beside its place, then moved over the place, one place after the other ({@link putInPlace} says what
 * a failed run leaves, and how to get a whole set back).
 *
 * Run it with `pnpm specimens:record`, which makes the review build first. It serves `.blume-review/` on its own port
 * (`pnpm preview:review`, in a process group of its own), opens each specimen page in Chromium with reduced motion
 * (so that nothing is caught mid-animation), and stops the server again by the process group's id, also when the
 * script is interrupted. It refuses to start while anything already answers on its port, and records only a server
 * that hands out the file it has put into this checkout's build, so that it never records a server it did not start.
 */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { chromium } from '@playwright/test'
import type { Browser } from '@playwright/test'

import { accessibilityTreeText } from '../lib/accessibility-tree.ts'
import { loadCatalog } from '../lib/catalog.ts'
import {
  BOXED_ELEMENTS,
  fingerprintOf,
  LOOK_PROPERTIES,
  readLook,
} from '../lib/still-styles.ts'

import {
  assertNothingAnswers,
  NODE_DISK,
  putInPlace,
  recordingJobs,
  recordJobs,
  stopServerOnSignal,
  waitForOwnServer,
} from './specimen-recording.ts'
import type { Recording, RecordingJob } from './specimen-recording.ts'

/** The port the script serves the review build on, apart from the end-to-end suite's 8821 and 8822. */
const PORT = 8823

/** Where the script serves the review build. */
const ORIGIN = `http://127.0.0.1:${PORT}`

/** Where the review build is, from the project root. */
const REVIEW_OUTPUT = '.blume-review/dist'

/** How long the script waits for the preview server to answer. */
const SERVER_START_TIMEOUT_MS = 30_000

/** How long whatever holds the port already has to answer, before the script takes it for something that holds it. */
const PORT_PROBE_TIMEOUT_MS = 2000

/** How long the script waits between two tries to reach the server. */
const SERVER_POLL_INTERVAL_MS = 250

/** How much of what the server said is kept, to show it when the server ends by itself. */
const SERVER_WORDS_KEPT = 2000

/** The mark a specimen page carries once its specimen has painted and settled. */
const READY = 'html[data-specimen-ready]'

/**
 * Starts the preview server of the review build in a process group of its own, so that stopping the group stops pnpm
 * and the server it starts.
 *
 * @param projectRoot - The project's folder.
 * @returns What says that the server has ended, with its last words (`null` while it runs), and what stops it.
 */
function startServer(projectRoot: string): {
  readonly ended: () => string | null
  readonly stop: () => void
} {
  let words = ''
  let end: string | null = null
  const server = spawn(
    'pnpm',
    ['preview:review', '--host', '127.0.0.1', '--port', String(PORT)],
    { cwd: projectRoot, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const keepWords = (chunk: Buffer): void => {
    words = `${words}${chunk.toString()}`.slice(-SERVER_WORDS_KEPT)
  }
  server.stdout.on('data', keepWords)
  server.stderr.on('data', keepWords)
  server.once('error', (error) => {
    end = `It could not start: ${error.message}.`
  })
  server.once('exit', (code) => {
    end = `It left with ${code}, and said:\n${words}`
  })
  return {
    ended: () => end,
    stop: (): void => {
      // A group that has ended has nothing to stop, and its id may be another program's by now
      if (end !== null || server.pid === undefined) {
        return
      }
      // A negative id names the process group the server leads
      process.kill(-server.pid, 'SIGTERM')
    },
  }
}

/**
 * Records one job: opens the specimen's page in its still state, in the job's window, and takes its picture, its look
 * and its tree.
 *
 * @param browser - The browser.
 * @param job - What to record.
 * @returns The recording.
 * @throws When the specimen never becomes ready.
 */
async function take(browser: Browser, job: RecordingJob): Promise<Recording> {
  const page = await browser.newPage({
    viewport: { width: job.window.widthPx, height: job.window.heightPx },
    reducedMotion: 'reduce',
  })
  await page.goto(`${ORIGIN}${job.address}`)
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
 * Serves the review build, records every shown variant's still and accessibility tree, writes them all, and stops the
 * server.
 *
 * @throws When something already answers on the script's port, the server does not start, or a specimen page never
 * becomes ready; nothing is written then. When the files cannot take their places ({@link putInPlace} says why and
 * what it left where).
 */
async function recordSpecimens(): Promise<void> {
  const projectRoot = process.cwd()
  const jobs = recordingJobs(
    loadCatalog({
      projectRoot,
      environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
    }),
  )
  await assertNothingAnswers(ORIGIN, fetch, PORT_PROBE_TIMEOUT_MS)
  const token = randomUUID()
  const proofName = `recording-${token}.txt`
  const proofPath = join(projectRoot, REVIEW_OUTPUT, proofName)
  writeFileSync(proofPath, token)
  const server = startServer(projectRoot)
  const leave = (): void => {
    rmSync(proofPath, { force: true })
    server.stop()
  }
  stopServerOnSignal({
    runner: process,
    stop: leave,
    exit: (code) => process.exit(code),
  })
  try {
    await waitForOwnServer({
      address: `${ORIGIN}/${proofName}`,
      text: token,
      request: fetch,
      ended: server.ended,
      timeoutMs: SERVER_START_TIMEOUT_MS,
      pauseMs: SERVER_POLL_INTERVAL_MS,
    })
    const browser = await chromium.launch()
    try {
      const files = await recordJobs(jobs, async (job) => take(browser, job))
      // Every recording is taken: the files change together
      putInPlace(files, projectRoot, NODE_DISK)
      console.log(`Wrote ${files.map(({ path }) => path).join(', ')}`)
    } finally {
      await browser.close()
    }
  } finally {
    leave()
  }
}

recordSpecimens().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
