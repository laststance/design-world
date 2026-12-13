import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The cookie notices whose second layer is a dialog placed under the bar that says what an answer costs (#1000,
 * `v1-wd-500`). Version 1's round of the four reviews read the main area going from 0 to 392px in WebKit when "More
 * options" was pressed. The read was the tool's own: before a click or a tap Playwright scrolls the control into view,
 * and WebKit reveals a control of the notice, which is sticky at the main area's foot, at the place it would stand
 * unstuck, the content's end (365px at 1280px, 31px for "Customise settings"). A reader's press, tap or key scrolls
 * nothing. So these tests press where the control stands, as a reader does (`page.mouse`, `page.touchscreen`, the keys),
 * and read the main area's `scrollTop`, the cost bar's place and the dialog's top as the dialog opens and closes.
 */

/** The two variants with the preference dialog, each with the control of its first layer that opens it. */
const VARIANTS = [
  { slug: 'three-column-bar', opener: 'More options' },
  { slug: 'illustrated-three-choice', opener: 'Customise settings' },
] as const

/**
 * Opens a variant's page in a window of a width.
 *
 * @param page - The browser's page.
 * @param slug - The variant's slug.
 * @param width - The window's width; a phone's window is 844px high, a laptop's 800px.
 */
async function openVariant(
  page: Page,
  slug: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 800 })
  await openSpecimen(page, `/specimens/cookie-consent-banner--${slug}`)
}

/**
 * Finds the middle of a control where it stands in the window, with no scroll: where a reader's pointer lands.
 *
 * @param control - The control.
 * @returns The point.
 */
async function middleOf(control: Locator): Promise<{ x: number; y: number }> {
  return control.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  })
}

/**
 * Reads, once the page has drawn two frames and the dialog's own moves have ended, where the main area stands, where the
 * cost bar's top is, and how far under the bar's foot the dialog's top stands (to the whole pixel below: the dialog
 * stands at the bar's foot rounded up, plus 8px).
 *
 * @param page - The specimen page.
 * @returns The three, in whole pixels, the dialog's gap `none` while no dialog shows.
 */
async function placeOfPage(page: Page): Promise<string> {
  return page.evaluate(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve)
      })
    })
    const dialog = document.querySelector('[role="dialog"]')
    await Promise.all(
      (dialog?.getAnimations({ subtree: true }) ?? []).map(
        async (animation) => animation.finished,
      ),
    )
    const bar = Array.from(document.querySelectorAll('main .rounded-lg')).find(
      (box) => /takes \d/u.test(box.textContent),
    )
    const barBox = bar?.getBoundingClientRect()
    const gap =
      dialog === null || barBox === undefined
        ? 'none'
        : String(Math.floor(dialog.getBoundingClientRect().top - barBox.bottom))
    return `main ${String(Math.round(document.querySelector('main')?.scrollTop ?? -1))}, bar at ${String(Math.round(barBox?.top ?? -1))}, dialog ${gap}`
  })
}

/**
 * Opens the dialog with a reader's use of its opener, reads the page, closes the dialog with a reader's way out, and
 * reads it again.
 *
 * @param page - The specimen page.
 * @param open - The reader's use of the opener: a press, a tap or a key.
 * @param close - The reader's way out of the dialog.
 * @returns The page's place at rest, with the dialog open, and once it has closed, in one line.
 */
async function placesOfOpenAndClose(
  page: Page,
  open: () => Promise<void>,
  close: () => Promise<void>,
): Promise<string> {
  const atRest = await placeOfPage(page)
  await open()
  await expect(page.getByRole('dialog')).toBeVisible()
  const opened = await placeOfPage(page)
  await close()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  return `${atRest} | ${opened} | ${await placeOfPage(page)}`
}

// protects=a mouse or keyboard reader who opens the cookie choices keeps the page where it was, with the bar that says what an answer costs 8px over the dialog, and gets the focus back on the opener after Escape (#1000, v1-wd-500); fails_when=the press, the dialog's first focus or its close scrolls the main area, or the dialog stands anywhere but under the bar; no_claim=Playwright's own scroll before a click, which WebKit makes 365px for a control of the sticky notice and no reader's press makes
test(
  "a press or Enter on the cookie notice's opener of its choices leaves the page where it stood with the cost bar over the dialog, and Escape and Save leave it there too, at 1280 px",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    const reads: string[] = []

    // Act
    // Each variant with the preference dialog
    for (const { slug, opener } of VARIANTS) {
      await openVariant(page, slug, 1280)
      const control = page.getByRole('button', { name: opener, exact: true })
      const pressed = await placesOfOpenAndClose(
        page,
        async () => {
          const point = await middleOf(control)
          await page.mouse.click(point.x, point.y)
        },
        async () => page.keyboard.press('Escape'),
      )
      await expect(control).toBeFocused()
      const keyed = await placesOfOpenAndClose(
        page,
        async () => page.keyboard.press('Enter'),
        async () => {
          const point = await middleOf(
            page.getByRole('button', { name: 'Save choices', exact: true }),
          )
          await page.mouse.click(point.x, point.y)
        },
      )
      reads.push(
        `${slug} press, Escape: ${pressed}`,
        `${slug} Enter, Save: ${keyed}`,
      )
    }

    // Assert
    expect(reads).toEqual([
      'three-column-bar press, Escape: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
      'three-column-bar Enter, Save: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
      'illustrated-three-choice press, Escape: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
      'illustrated-three-choice Enter, Save: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
    ])
  },
)

// A finger in a phone's window, in every project
test.describe('with a finger in a phone window', () => {
  test.use({ hasTouch: true })

  // protects=a finger that opens the cookie choices on a phone keeps the page where it was, with the cost bar 8px over the dialog, and closing it leaves the page there (#1000, v1-wd-500); fails_when=the tap, the dialog's first focus or its close scrolls the main area; no_claim=Playwright's own scroll before a tap, which no finger makes
  test("a tap on the cookie notice's opener of its choices and on the dialog's close leaves the page where it stood with the cost bar over the dialog, at 342 and 390 px", async ({
    page,
  }) => {
    // Arrange
    const reads: string[] = []

    // Act
    // The stage's phone window and a phone's
    for (const width of [342, 390]) {
      // Each variant with the preference dialog
      for (const { slug, opener } of VARIANTS) {
        await openVariant(page, slug, width)
        const tapped = await placesOfOpenAndClose(
          page,
          async () => {
            const point = await middleOf(
              page.getByRole('button', { name: opener, exact: true }),
            )
            await page.touchscreen.tap(point.x, point.y)
          },
          async () => {
            const point = await middleOf(
              page.getByRole('button', {
                name: 'Close without changing the answer',
              }),
            )
            await page.touchscreen.tap(point.x, point.y)
          },
        )
        reads.push(`${String(width)} ${slug}: ${tapped}`)
      }
    }

    // Assert
    expect(reads).toEqual([
      '342 three-column-bar: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
      '342 illustrated-three-choice: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
      '390 three-column-bar: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
      '390 illustrated-three-choice: main 0, bar at 16, dialog none | main 0, bar at 16, dialog 8 | main 0, bar at 16, dialog none',
    ])
  })
})
