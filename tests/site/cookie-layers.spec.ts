import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import {
  readControlsCoveredByLayers,
  readFirstLayerButtonsOnTop,
  readSampleBarUnderScrim,
} from './painted-layers.ts'

/**
 * The variants of the cookie consent banner that open a dialog of choices: four from their first layer (Customise,
 * Manage cookies, Customise settings, More options) and one that is the dialog itself.
 */
const PREFERENCE_SLUGS = [
  'three-button-card',
  'bottom-bar-manage',
  'illustrated-three-choice',
  'three-column-bar',
  'preference-dialog',
] as const

/** The four of them that stand behind a first layer, which stays on the page under the dialog. */
const LAYERED_SLUGS = PREFERENCE_SLUGS.filter(
  (slug) => slug !== 'preference-dialog',
)

/** The variants whose dialog dims the page behind it with a scrim: the modal first layer and the five preference layers. */
const SCRIM_SLUGS = ['modal-decline-accept', ...PREFERENCE_SLUGS] as const

/** The windows of a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/**
 * Opens a cookie specimen with its dialog showing: the variant that is a dialog arrives with it, and the others open it
 * with the button of their first layer.
 *
 * Motion is reduced, so that nothing is mid-transition when the page is measured.
 *
 * @param page - The page.
 * @param slug - The variant's slug, after `cookie-consent-banner--`.
 * @param size - The window.
 */
async function openDialog(
  page: Page,
  slug: string,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize(size)
  await page.goto(`/specimens/cookie-consent-banner--${slug}?state=open`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const manage = page.getByRole('button', {
    name: /^(Customise|Customise settings|More options|Manage cookies)$/u,
  })
  // Only a variant whose first layer opens the choices has the button
  if ((await manage.count()) > 0) {
    await manage.first().click()
  }
  await expect(page.getByRole('dialog')).toBeVisible()
}

// Each variant with a dialog of choices, in each window: the dialog is the top layer, whatever the first layer behind it
for (const slug of PREFERENCE_SLUGS) {
  // Each window gets a test of its own
  for (const size of WINDOWS) {
    test(`${slug} at ${String(size.width)} px draws every control of its Manage cookies dialog on top, with no first layer painted over it`, async ({
      page,
    }) => {
      // Arrange
      await openDialog(page, slug, size)

      // Act
      const { controls, covered } = await page.evaluate(
        readControlsCoveredByLayers,
      )

      // Assert
      expect(controls).toBeGreaterThan(8)
      expect(covered).toEqual([])
    })
  }
}

// A first layer stays on the page under its dialog, dimmed with the page: the scrim is over it, and none of it is on top
for (const slug of LAYERED_SLUGS) {
  // Each window gets a test of its own
  for (const size of WINDOWS) {
    test(`${slug} at ${String(size.width)} px keeps its first layer under the scrim while the dialog is open, so that none of its buttons is drawn on top`, async ({
      page,
    }) => {
      // Arrange
      await openDialog(page, slug, size)

      // Act
      const { buttons, onTop } = await page.evaluate(readFirstLayerButtonsOnTop)

      // Assert
      expect(buttons).toBeGreaterThanOrEqual(2)
      expect(onTop).toEqual([])
    })
  }
}

// The words that say what an answer costs are the specimen's own: the scrim leaves them at their colours
for (const slug of SCRIM_SLUGS) {
  // Each window gets a test of its own
  for (const size of WINDOWS) {
    test(`${slug} at ${String(size.width)} px leaves the bar that says what an answer costs outside the scrim, wherever the dialog does not cover it`, async ({
      page,
    }) => {
      // Arrange
      await openDialog(page, slug, size)

      // Act
      const { measured, dimmed } = await page.evaluate(readSampleBarUnderScrim)

      // Assert
      expect(measured).toBeGreaterThanOrEqual(16)
      expect(dimmed).toEqual([])
    })
  }
}

/** The variants whose first layer is a card or a bar on the page, which an answer takes away. */
const NOTICE_SLUGS = [
  'corner-accept-reject',
  'three-button-card',
  'illustrated-three-choice',
  'corner-switch-panel',
  'three-column-bar',
  'bottom-bar-manage',
  'ok-only-notice',
] as const

/** What one frame of a layer in motion shows: the milliseconds since the press, and the layer's opacity (`null` once it is gone). */
interface LayerFrame {
  readonly milliseconds: number
  readonly opacity: number | null
}

/**
 * Presses a button in the page and reads the opacity of a layer on every animation frame for 500 ms.
 *
 * @param page - The page.
 * @param pressed - The accessible name of the button, as a pattern of its words.
 * @param layerSelector - Which layer to read: the first layer's region or the open dialog.
 * @returns One line for each frame, from the press on.
 */
async function framesOfLayerAfterPress(
  page: Page,
  pressed: { readonly pattern: string },
  layerSelector: string,
): Promise<LayerFrame[]> {
  return page.evaluate(
    async ({ pattern, selector }) => {
      const matcher = new RegExp(pattern, 'u')
      const button = Array.from(document.querySelectorAll('button')).find(
        (candidate) =>
          matcher.test(
            (
              candidate.getAttribute('aria-label') ??
              candidate.textContent ??
              ''
            ).trim(),
          ),
      )
      // A button the page does not have is a mistake of the test
      if (button === undefined) {
        throw new Error(`The page has no button named ${pattern}.`)
      }
      const frames: { milliseconds: number; opacity: number | null }[] = []
      const start = performance.now()
      button.click()
      await new Promise<void>((resolve) => {
        const read = (now: number): void => {
          const layer = document.querySelector(selector)
          frames.push({
            milliseconds: now - start,
            opacity:
              layer === null ? null : Number(getComputedStyle(layer).opacity),
          })
          // Frames are read for half a second after the press
          if (now - start < 500) {
            requestAnimationFrame(read)
          } else {
            resolve()
          }
        }
        requestAnimationFrame(read)
      })
      return frames
    },
    { pattern: pressed.pattern, selector: layerSelector },
  )
}

// A first layer leaves as it comes: it fades over about 200 ms and is then taken away, and it fades back in
for (const slug of NOTICE_SLUGS) {
  test(`${slug} fades its first layer out over about 200 ms after an answer and in again when Cookie settings brings it back, never in one frame`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto(`/specimens/cookie-consent-banner--${slug}?state=open`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    await expect(
      page.getByRole('region', { name: 'Cookie notice' }),
    ).toBeVisible()
    const region = '[aria-label="Cookie notice"]'

    // Act
    const leaving = await framesOfLayerAfterPress(
      page,
      { pattern: '^(Accept|Accept all|Accept all cookies|OK)$' },
      region,
    )
    const returning = await framesOfLayerAfterPress(
      page,
      { pattern: '^Cookie settings$' },
      region,
    )

    // Assert
    const goneFrame = leaving.find((frame) => frame.opacity === null)
    expect(leaving[0]?.opacity).toBeGreaterThan(0.9)
    expect(
      leaving.filter(
        (frame) =>
          frame.opacity !== null &&
          frame.opacity > 0.02 &&
          frame.opacity < 0.98,
      ).length,
    ).toBeGreaterThanOrEqual(2)
    expect(goneFrame?.milliseconds).toBeGreaterThanOrEqual(150)
    expect(goneFrame?.milliseconds).toBeLessThanOrEqual(320)
    expect(returning[0]?.opacity).toBeLessThan(0.5)
    expect(
      returning.filter(
        (frame) =>
          frame.opacity !== null &&
          frame.opacity > 0.02 &&
          frame.opacity < 0.98,
      ).length,
    ).toBeGreaterThanOrEqual(2)
    expect(returning.at(-1)?.opacity).toBe(1)
  })
}

test('a reader who asked for less motion has the first layer gone in the first frame after an answer and in place in the first frame after it returns', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto(
    '/specimens/cookie-consent-banner--corner-accept-reject?state=open',
  )
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const region = '[aria-label="Cookie notice"]'

  // Act
  const leaving = await framesOfLayerAfterPress(
    page,
    { pattern: '^Accept$' },
    region,
  )
  const returning = await framesOfLayerAfterPress(
    page,
    { pattern: '^Cookie settings$' },
    region,
  )

  // Assert
  expect(leaving[0]?.opacity).toBeNull()
  expect(returning[0]?.opacity).toBe(1)
})

test('the modal fades out over about 200 ms after Decline and is then taken away, never in one frame', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto(
    '/specimens/cookie-consent-banner--modal-decline-accept?state=open',
  )
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.getByRole('dialog')).toBeVisible()
  // The dialog's own fade-in has run
  await page.waitForTimeout(400)

  // Act
  const leaving = await framesOfLayerAfterPress(
    page,
    { pattern: '^Decline$' },
    '[role="dialog"]',
  )

  // Assert
  const goneFrame = leaving.find((frame) => frame.opacity === null)
  expect(
    leaving.filter(
      (frame) =>
        frame.opacity !== null && frame.opacity > 0.02 && frame.opacity < 0.98,
    ).length,
  ).toBeGreaterThanOrEqual(2)
  expect(goneFrame?.milliseconds).toBeGreaterThanOrEqual(150)
})
