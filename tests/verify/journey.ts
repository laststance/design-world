import { appendFile, writeFile } from 'node:fs/promises'

import { expect, test as base } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** What a journey keeps of each moment it names, beside the video and the trace Playwright records of the whole run. */
export interface Evidence {
  /**
   * Keeps the moment: a picture of the window (`NN-<name>.png`), the accessibility tree of the page or of the given
   * part (`NN-<name>.aria.yml`) and a line of `journal.jsonl` with the address and what holds the focus.
   */
  readonly capture: (name: string, part?: Locator) => Promise<void>
}

/** One line of `journal.jsonl`: a moment a journey captured. */
interface JournalLine {
  readonly step: number
  readonly name: string
  readonly url: string
  readonly focus: string
  readonly picture: string
  readonly tree: string
  readonly at: string
}

/**
 * Describes the element that holds the keyboard's focus, through the frames of the same origin it lies in (the stage's
 * specimen is one): its tag, its role and its name, as a reader of the journal needs them.
 *
 * @param page - The page a journey drives.
 * @returns A short description such as `iframe > button "Close"`, or `body` when no control holds the focus.
 */
async function focusOf(page: Page): Promise<string> {
  return page.evaluate(() => {
    const frames: string[] = []
    let focused = document.activeElement
    // Each frame that holds the focus hands it to an element of its own document
    while (focused instanceof HTMLIFrameElement) {
      frames.push('iframe')
      focused = focused.contentDocument?.activeElement ?? null
    }
    // A document whose focus rests on its body has no control to name
    if (focused === null || focused instanceof HTMLBodyElement) {
      return [...frames, 'body'].join(' > ')
    }
    const name =
      focused.getAttribute('aria-label') ??
      focused.textContent?.trim().replace(/\s+/gu, ' ').slice(0, 60) ??
      ''
    const role = focused.getAttribute('role')
    const roleMark = role === null ? '' : `[role=${role}]`
    return [
      ...frames,
      `${focused.tagName.toLowerCase()}${roleMark} "${name}"`,
    ].join(' > ')
  })
}

/**
 * The `test` of a journey: Playwright's own, with an `evidence` fixture that keeps the moments a journey names in the
 * run's evidence folder, and that fails the journey on a console error or a page error, as the production QA does.
 *
 * It exists so that every proof of a change carries the same evidence: the video and the trace that the configuration
 * (`verify.config.ts`) records, a picture and an accessibility tree of each moment, the focus at each moment, and the
 * page's errors. Called by every journey, the committed ones in `tests/verify/journeys/` and the ones an agent writes
 * for its own change in `.claude/verify/journeys/` of its worktree; `.claude/skills/verify/verify.sh run` runs them.
 *
 * @example
 * ```ts
 * import { journeyTest as test } from '../journey.ts'
 *
 * test('switches the stage', async ({ page, evidence }) => {
 *   await page.goto('/atlas/components/drawer')
 *   await evidence.capture('opened')
 * })
 * ```
 */
export const journeyTest = base.extend<{ evidence: Evidence }>({
  evidence: async ({ page }, use, testInfo) => {
    const errors: string[] = []
    page.on('console', (message) => {
      // Only an error counts: the site logs nothing else a reader would see as a fault
      if (message.type() === 'error') {
        errors.push(`console: ${message.text()}`)
      }
    })
    page.on('pageerror', (error) => {
      errors.push(`page: ${error.message}`)
    })
    let step = 0
    await use({
      capture: async (name, part) => {
        step += 1
        const stem = `${String(step).padStart(2, '0')}-${name}`
        const picture = testInfo.outputPath(`${stem}.png`)
        const tree = testInfo.outputPath(`${stem}.aria.yml`)
        await page.screenshot({ path: picture })
        await writeFile(
          tree,
          await (part ?? page.locator('body')).ariaSnapshot(),
        )
        const line: JournalLine = {
          step,
          name,
          url: page.url(),
          focus: await focusOf(page),
          picture,
          tree,
          at: new Date().toISOString(),
        }
        await appendFile(
          testInfo.outputPath('journal.jsonl'),
          `${JSON.stringify(line)}\n`,
        )
      },
    })
    await writeFile(
      testInfo.outputPath('errors.json'),
      JSON.stringify(errors, null, 2),
    )
    expect(errors, 'console and page errors while the journey ran').toEqual([])
  },
})
