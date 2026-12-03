/**
 * The review helper: the owner's way to publish. It shows what waits, one item at a time (a link with what to look
 * for, a draft variant as it runs), and on the owner's yes writes today's date into `lastSeen`, or `checked`, with the
 * hash of what was looked at. It is the only thing that writes either. `--summary` prints what waits and needs no
 * terminal; `--take-down <variant-id>` makes a published variant and the decisions that compare it drafts again.
 *
 * Run it with `pnpm review`, at a terminal. It makes the review build of this checkout and serves it from a server of
 * its own, so that what the owner looks at is what the hash is taken from; started without a terminal it stops at once
 * with an error (DW2001) and changes nothing.
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'

import { chromium } from '@playwright/test'

import { readCatalogFiles } from '../lib/catalog.ts'
import { ReviewError } from '../lib/review-errors.ts'
import { specimenViolations } from '../lib/specimen-accessibility.ts'

import { ownReviewServer } from './own-review-server.ts'
import { browserOpener, localDay, reviewCommand } from './review-command.ts'
import { waitingItems } from './review-items.ts'
import { outcomeLines, runReview, runTakeDown } from './review-session.ts'
import { reviewSummary } from './review-summary.ts'

/** The port the helper serves the review build on, apart from the suites' and the recorder's (8821 to 8824). */
const PORT = 8825

/**
 * Opens an address in the owner's browser, and does not wait for it.
 *
 * @param address - The address.
 */
function openInBrowser(address: string): void {
  const { program, args } = browserOpener(process.platform, address)
  spawn(program, args, { detached: true, stdio: 'ignore' }).unref()
}

/** What the session needs of the terminal and the project's files, before the review build runs. */
type TerminalPorts = Pick<
  Parameters<typeof runReview>[1],
  'ask' | 'day' | 'open' | 'read' | 'say' | 'write'
>

/**
 * Reviews what waits: makes the review build of this checkout, serves it from a server of the helper's own, and walks
 * the owner through each item.
 *
 * @param projectRoot - The project's folder.
 * @param items - What waits.
 * @param ports - The terminal and the project's files.
 */
async function reviewItems(
  projectRoot: string,
  items: ReturnType<typeof waitingItems>,
  ports: TerminalPorts,
): Promise<void> {
  // With nothing to review there is nothing to build or to ask
  if (items.length === 0) {
    return
  }
  // The review build of this checkout, with no host's address in it: what the owner looks at is what is hashed
  execFileSync('pnpm', ['build:review'], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: { ...process.env, SITE_URL: '', VERCEL: '' },
  })
  const server = await ownReviewServer({ projectRoot, port: PORT })
  const browser = await chromium.launch()
  try {
    // With reduced motion, so that the check reads no specimen in the middle of a move
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const outcome = await runReview(items, {
      ...ports,
      origin: server.origin,
      accessibilityViolations: async (item) =>
        specimenViolations(context, `${server.origin}${item.specimen}`),
    })
    console.log(outcomeLines(outcome).join('\n'))
  } finally {
    await browser.close()
    server.leave()
  }
}

/**
 * Gives the session the owner's terminal and the project's files.
 *
 * @param projectRoot - The project's folder.
 * @param today - The moment the helper started at.
 * @returns The ports, and how to let the terminal go.
 */
function terminalPorts(
  projectRoot: string,
  today: Date,
): { readonly ports: TerminalPorts; readonly close: () => void } {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  return {
    close: (): void => {
      terminal.close()
    },
    ports: {
      say: (line): void => {
        console.log(line)
      },
      ask: async (question) => terminal.question(question),
      open: openInBrowser,
      read: (file) =>
        existsSync(join(projectRoot, file))
          ? readFileSync(join(projectRoot, file), 'utf8')
          : null,
      write: (file, text): void => {
        writeFileSync(join(projectRoot, file), text)
      },
      day: localDay(today),
    },
  }
}

/**
 * Prints the summary, then does what the helper was started for: nothing more, the review, or a take-down.
 *
 * @throws {@link ReviewError} for a start it refuses; any other error stops a session, and what was answered before it
 * stays written.
 */
async function review(): Promise<void> {
  const command = reviewCommand({
    args: process.argv.slice(2),
    hasTerminal: process.stdin.isTTY && process.stdout.isTTY,
  })
  const projectRoot = process.cwd()
  const files = readCatalogFiles(projectRoot)
  const today = new Date()
  console.log(reviewSummary(files, today).join('\n'))
  // The summary alone: nothing is asked and nothing is written
  if (command.kind === 'summary') {
    return
  }
  const { ports, close } = terminalPorts(projectRoot, today)
  try {
    // A take-down changes files alone, and needs no running build; a review shows the build of this checkout
    await (command.kind === 'take-down'
      ? runTakeDown(files, command.variantId, ports)
      : reviewItems(projectRoot, waitingItems(files, today), ports))
  } finally {
    close()
  }
}

review().catch((error: unknown) => {
  // The helper's own errors are a sentence to read; any other is shown whole
  console.error(error instanceof ReviewError ? error.message : error)
  process.exitCode = 1
})
