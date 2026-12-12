import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The form's accordion, one section open at a time (`/specimens/form--sections`, issue #499). A press on a closed section
 * below the open one closes the open one above it, and the host scrolls the page back by what that fold takes away
 * (`DESIGN.md`, "A press holds in every state of its specimen"). The press sweep (`specimen-presses.spec.ts`) brings each
 * control to the window's middle before it presses, which always leaves the page room to scroll back; a reader arrives
 * with the page at its top and presses a summary where it lies, which the four visual reviews of 2026-12-11 did, and the
 * summary went 166px up from under the pointer. This test presses where a reader does: from the page's top, with the
 * least scroll that shows the summary.
 */

/** The window of a laptop, in px: the sweep's own. */
const LAPTOP_WINDOW = { width: 1280, height: 720 }

/** Frames to wait after the fold's animations end: the hold lets go after 12 frames in which the summary stood still. */
const FRAMES_AFTER_FOLD = 20

/**
 * Brings a summary into view with the least scroll a reader makes (its foot to the window's foot, and only when it lies
 * below the window), presses its middle with the mouse, and reads where it stood and where it rests.
 *
 * @param page - The specimen's page.
 * @param name - The words of the summary.
 * @returns The summary's top before the press and once the page rests, in px from the window's top.
 */
async function pressWhereItLies(
  page: Page,
  name: string,
): Promise<{ readonly stoodPx: number; readonly restsPx: number }> {
  const summary = page.locator('details.acc > summary', { hasText: name })
  const stoodPx = await summary.evaluate((element) => {
    // A summary below the window is brought up until its foot stands at the window's foot, no further
    if (element.getBoundingClientRect().bottom > window.innerHeight) {
      element.scrollIntoView({ block: 'end', behavior: 'instant' })
    }
    return element.getBoundingClientRect().top
  })
  const box = await summary.boundingBox()
  // A summary the page does not draw cannot be pressed
  if (box === null) {
    throw new Error(`The summary "${name}" is not drawn.`)
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  const restsPx = await summary.evaluate(async (element, frames) => {
    const accordion = element.closest('form')
    // The folds of the accordion's sections, each to its end or its cancel (the spinner of Sending turns for ever)
    await Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.target !== null &&
            accordion?.contains(animation.effect.target) === true,
        )
        .map(async (animation) => animation.finished.catch(() => animation)),
    )
    // The hold scrolls the page frame by frame after the fold has ended
    for (let frame = 0; frame < frames; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return element.getBoundingClientRect().top
  }, FRAMES_AFTER_FOLD)
  return { stoodPx, restsPx }
}

// protects=a press on a closed section of the form's accordion below the open one leaves the pressed summary under the mouse, with the page arrived at its top (#499); fails_when=the accordion stands in the page's first window, where the fold above takes the summary 166px up and the page has no scroll to take back, or the hold stops scrolling the page back; no_claim=a window taller than the page down to the accordion
test(
  "a press on a closed section of the form's accordion below the open one leaves its summary under the pointer, from the page's top, at 1280 px",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize(LAPTOP_WINDOW)
    await openSpecimen(page, '/specimens/form--sections')

    // Act
    const yourProject = await pressWhereItLies(page, 'Your project')
    const reviewAndSend = await pressWhereItLies(page, 'Review and send')

    // Assert
    expect(
      Math.abs(yourProject.restsPx - yourProject.stoodPx),
    ).toBeLessThanOrEqual(1)
    expect(
      Math.abs(reviewAndSend.restsPx - reviewAndSend.stoodPx),
    ).toBeLessThanOrEqual(1)
    await expect(
      page.locator('details.acc', { hasText: 'Review and send' }),
    ).toHaveAttribute('open', '')
  },
)
