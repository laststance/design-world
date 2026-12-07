import { expect, test } from '@playwright/test'
import type { Browser, BrowserContextOptions } from '@playwright/test'

import { narrowStillContextOf } from '../../lib/specimen-window.ts'

import { builtAddresses } from './built-pages.ts'
import { recordedVariants, stillRecordings } from './recorded-variants.ts'

/**
 * The still of a phone's stage is the specimen as the live frame draws it on a phone (`DESIGN.md`, "Specimens", the rule "A
 * phone's stage has a still of its own width, for every variant"; the visual review of #186, `pr186-vl-2`). The still is
 * taken with a touch screen ({@link narrowStillContextOf}), so that its controls have the 44px of a finger that the frame has;
 * taken with a mouse's 40px, the content stood 8 to 24px elsewhere and the page moved when the specimen came in.
 *
 * This file opens the specimen page as the recording opens it, and the entry page as a phone does, and holds the box of
 * every element of the one to the box of the same element in the other.
 */

/** The variants it reads: three whose controls have a finger's 44px, one of a laptop's window, and two that hold no such control. */
const VARIANTS = [
  'action-sheet--note-actions',
  'app-shortcut--home-screen',
  'bottom-sheet--standard',
  'virtual-keyboard--contact-card',
  'widget--sizes',
  'modal--confirm',
]

/** How far a box of the still may stand from the same box of the frame, in px: what a pixel of rounding is. */
const SAME_BOX_PX = 1

/** One element of a page: its name, its place and its size. */
interface Box {
  readonly name: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Reads the box of every element of the page, in the order of the document. Runs in the page.
 *
 * @returns One box for each element of the body that is not a script or a style.
 */
function readBoxes(): Box[] {
  return Array.from(document.body.querySelectorAll('*'))
    .filter((element) => !['SCRIPT', 'STYLE'].includes(element.tagName))
    .map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return {
        name: `${element.localName}.${(element.getAttribute('class') ?? '').slice(0, 30)}`,
        x,
        y,
        width,
        height,
      }
    })
}

/**
 * Says how many boxes of one read stand somewhere else in the other, and how far the furthest is.
 *
 * @param still - The boxes of the specimen page opened as the recording opens it.
 * @param frame - The boxes of the stage's live frame on a phone.
 * @returns The number of elements of each read, how many moved or changed size by more than {@link SAME_BOX_PX}, and the
 * greatest difference in px.
 */
function compareBoxes(
  still: readonly Box[],
  frame: readonly Box[],
): { elements: string; moved: number; furthestPx: number } {
  let moved = 0
  let furthestPx = 0
  // Each element of the still against the element at the same place of the frame
  still.forEach((box, index) => {
    const other = frame[index]
    // A frame with fewer elements is counted by the lengths below
    if (other === undefined) {
      return
    }
    const difference = Math.max(
      Math.abs(box.x - other.x),
      Math.abs(box.y - other.y),
      Math.abs(box.width - other.width),
      Math.abs(box.height - other.height),
    )
    furthestPx = Math.max(furthestPx, difference)
    // A box that stands further off than a pixel is one the reader sees move
    if (difference > SAME_BOX_PX) {
      moved += 1
    }
  })
  return {
    elements: `${String(still.length)} of ${String(frame.length)}`,
    moved,
    furthestPx: Math.round(furthestPx * 10) / 10,
  }
}

/**
 * Reads the specimen page of a variant as a browser of the given kind opens it, the way the recording of its narrow still
 * does.
 *
 * @param browser - The browser.
 * @param baseURL - Where the build is served.
 * @param variantId - The variant.
 * @param context - What the browser is: a phone with a touch screen, or a window with a mouse.
 * @returns The boxes of the page's elements.
 */
async function boxesOfStillPage(
  browser: Browser,
  baseURL: string | undefined,
  variantId: string,
  context: BrowserContextOptions,
): Promise<Box[]> {
  const variant = recordedVariants().find(({ id }) => id === variantId)
  // A variant that has no file is a mistake of the test
  if (variant === undefined) {
    throw new Error(`There is no variant ${variantId}.`)
  }
  const narrow = stillRecordings(variant)[1]
  // A variant has a narrow still: it is the second of its two recordings
  if (narrow === undefined) {
    throw new Error(`The variant ${variantId} has no narrow still.`)
  }
  const browserContext = await browser.newContext({
    ...context,
    baseURL,
    reducedMotion: 'reduce',
  })
  const page = await browserContext.newPage()
  await page.goto(narrow.address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const boxes = await page.evaluate(readBoxes)
  await browserContext.close()
  return boxes
}

/**
 * Reads the stage's live frame of a variant on a phone: the entry page at 390px with a touch screen, once the frame is ready.
 *
 * @param browser - The browser.
 * @param baseURL - Where the build is served.
 * @param variantId - The variant.
 * @returns The boxes of the frame's elements.
 */
async function boxesOfLiveFrame(
  browser: Browser,
  baseURL: string | undefined,
  variantId: string,
): Promise<Box[]> {
  const entry = recordedVariants().find(({ id }) => id === variantId)?.entry
  const address = builtAddresses('.html').find((candidate) =>
    candidate.endsWith(`/${entry ?? ''}`),
  )
  // An entry that has no page is a mistake of the test
  if (address === undefined) {
    throw new Error(`There is no entry page for ${variantId}.`)
  }
  const browserContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    baseURL,
    reducedMotion: 'reduce',
  })
  const page = await browserContext.newPage()
  await page.goto(`${address}?variant=${variantId}`)
  await expect(page.locator('.stage-view[data-phase="ready"]')).toBeVisible()
  const frame = await page.locator('iframe.stage-frame').elementHandle()
  const content = await frame?.contentFrame()
  // A stage whose frame never loaded is a failure of the stage, said here
  if (content === null || content === undefined) {
    throw new Error(`The stage of ${variantId} has no live frame.`)
  }
  const boxes = await content.evaluate(readBoxes)
  await browserContext.close()
  return boxes
}

// Each variant gets a test of its own, so that the one that differs names itself
for (const variantId of VARIANTS) {
  test(
    `the narrow still of ${variantId} is taken as the phone's stage draws the live specimen: no box of it stands more than a pixel from the frame's`,
    { tag: '@chromium' },
    async ({ baseURL, browser }) => {
      // Arrange
      const variant = recordedVariants().find(({ id }) => id === variantId)
      const context = narrowStillContextOf(variant?.platform ?? 'web')

      // Act
      const still = await boxesOfStillPage(browser, baseURL, variantId, context)
      const frame = await boxesOfLiveFrame(browser, baseURL, variantId)

      // Assert
      expect(compareBoxes(still, frame)).toEqual({
        elements: `${String(frame.length)} of ${String(frame.length)}`,
        moved: 0,
        furthestPx: 0,
      })
    },
  )
}

test(
  "the comparison finds the fault it guards: the still of action-sheet--note-actions taken with a mouse's sizes has most of its boxes elsewhere than the phone's frame has them",
  { tag: '@chromium' },
  async ({ baseURL, browser }) => {
    // Arrange
    const variantId = 'action-sheet--note-actions'

    // Act
    // The window of the phone's stage, with a mouse: how the narrow stills were taken before they were taken as a phone
    const still = await boxesOfStillPage(browser, baseURL, variantId, {
      viewport: { width: 342, height: 844 },
    })
    const frame = await boxesOfLiveFrame(browser, baseURL, variantId)
    const found = compareBoxes(still, frame)

    // Assert
    // 132 of the 159 elements stood 1 to 8px elsewhere when the still was taken this way
    expect(found.moved).toBeGreaterThan(100)
    expect(found.furthestPx).toBeGreaterThanOrEqual(8)
  },
)
