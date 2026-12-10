import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { fromPage, readBrokenCodeTokens } from './specimen-fit.ts'

/**
 * A code token stays whole on its line (`DESIGN.md`, "A code token stays whole on its line"). The visual reviews after
 * the audit of version 1 found tokens of code broken inside themselves on three specimens, in the three engines: the job
 * log's test references broken after their slash in Firefox ("checks/" over "slots.spec.ts:22:3") and inside their line
 * number in the stage's 342px ("checks/slots.spec.ts:2" over "2:3"), the Wrapped state's flags after their dashes ("--"
 * over "include-paid") and the query line's help at a hyphen ("-" over "word", "min-" over "shares:3"; findings
 * `pr555-dr-101`, `pr555-vl-101`, `pr555-wd-101`, `pr555-mi-101`, `pr563-dr-109`, `pr555-vl-102`, `pr555-wd-102`,
 * `pr548-vl-101` and `pr548-wd-102`, #583). This file opens those specimens at 342 and 390px in a phone's window and at
 * 342, 390, 768 and 1280px in a desktop's, in Chromium, Firefox and WebKit, and fails on any token of code that stands on
 * two lines.
 * The read is tried first on a page that is wrong in one way each.
 */

/** The specimens whose tokens of code broke inside themselves (#583). */
const CODE_TOKEN_SPECIMENS: readonly string[] = [
  '/specimens/code-block--job-log-with-digest',
  '/specimens/code-block--states',
  '/specimens/property-filter--form-and-query-line',
]

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** The height of every window: tall enough for a phone held upright, which is what a page's width is judged in. */
const WINDOW_HEIGHT_PX = 844

/**
 * Opens a specimen page and reads its broken tokens of code at each width.
 *
 * @param page - The browser's page, in a window of the kind the widths are of.
 * @param address - The specimen's page.
 * @param widths - The window widths to read at, in px.
 * @returns One line for each broken token, with the address and the width.
 */
async function brokenTokensOf(
  page: Page,
  address: string,
  widths: readonly number[],
): Promise<string[]> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
  const faults: string[] = []
  // Each width: the window is resized and the page lays out again
  for (const width of widths) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    // Two frames, so that a container query and a grid have settled
    await page.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        }),
    )
    const found = await fromPage(page, readBrokenCodeTokens)
    faults.push(
      ...found.map((fault) => `${address} at ${String(width)}px: ${fault}`),
    )
  }
  return faults
}

// The stage's window on a phone and a phone's own, with a touch screen, whose larger targets narrow a log's lines
test.describe('in a phone window', () => {
  test.use({
    viewport: { width: 342, height: WINDOW_HEIGHT_PX },
    hasTouch: true,
    isMobile: true,
  })

  test(
    "no token of the job log's references, the Wrapped state's flags or the query line's help breaks inside itself at 342 and 390 px",
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const found: string[] = []

      // Act
      for (const address of CODE_TOKEN_SPECIMENS) {
        found.push(...(await brokenTokensOf(page, address, [342, 390])))
      }

      // Assert
      expect(found).toEqual([])
    },
  )
})

// A narrow window, a tablet's and a laptop's, with a mouse
test.describe('in a desktop window', () => {
  test(
    "no token of the job log's references, the Wrapped state's flags or the query line's help breaks inside itself at 342, 390, 768 and 1280 px",
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const found: string[] = []

      // Act
      for (const address of CODE_TOKEN_SPECIMENS) {
        found.push(
          ...(await brokenTokensOf(page, address, [342, 390, 768, 1280])),
        )
      }

      // Assert
      expect(found).toEqual([])
    },
  )
})

test(
  'the code token measure names a flag broken after its dashes, an operator broken at its hyphen and a token wider than its line, also inside a folded disclosure, and passes a token kept whole, a hyphenated word of a sentence, a box that says its subject is the break and a token on one line',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.setContent(`<body style="margin: 0; font: 16px monospace">
      <pre style="width: 20ch; margin: 0; font: inherit; white-space: pre-wrap">worklog export --include-paid</pre>
      <p style="width: 14ch">Type <code style="font: inherit">min-shares:3</code> now</p>
      <p style="width: 10ch; overflow-wrap: anywhere">checks/slots.spec.ts:22:3</p>
      <p style="width: 14ch">Type <code style="font: inherit; white-space: nowrap">min-likes:20</code> now</p>
      <p style="width: 72px; font: 16px sans-serif">A well-known name</p>
      <p data-breaks-words="the subject of this box is where a word breaks" style="width: 10ch; word-break: break-all">reports/invoices.csv</p>
      <p style="width: 40ch"><code style="font: inherit">--include-open</code></p>
      <details><summary>Open</summary><pre style="width: 20ch; margin: 0; font: inherit; white-space: pre-wrap">worklog export --include-open</pre></details>
    </body>`)

    // Act
    const faults = await fromPage(page, readBrokenCodeTokens)
    const isStillClosed = await page.evaluate(
      () => !document.querySelector('details')?.open,
    )

    // Assert
    expect(faults).toEqual([
      expect.stringMatching(
        /^"--include-paid" in pre breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
      expect.stringMatching(
        /^"min-shares:3" in code breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
      expect.stringMatching(
        /^"checks\/slots\.spec\.ts:22:3" in p breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
      expect.stringMatching(
        /^"--include-open" in pre breaks inside the token \(\d+px, its line \d+px\)$/u,
      ),
    ])
    // The disclosure is put back as it was
    expect(isStillClosed).toBe(true)
  },
)
