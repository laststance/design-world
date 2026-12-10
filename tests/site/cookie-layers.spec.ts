import { expect, test } from '@playwright/test'
import type { JSHandle, Page } from '@playwright/test'

import {
  readControlsCoveredByLayers,
  readFirstLayerButtonsOnTop,
  readWhatCoversSampleBar,
} from './painted-layers.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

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
    test(`${slug} at ${String(size.width)} px leaves the bar that says what an answer costs outside the scrim and clear of the dialog, which stands under it`, async ({
      page,
    }) => {
      // Arrange
      await openDialog(page, slug, size)

      // Act
      const { measured, covered } = await page.evaluate(readWhatCoversSampleBar)

      // Assert
      expect(measured).toBeGreaterThanOrEqual(16)
      expect(covered).toEqual([])
    })
  }
}

/** Where the sample bar's foot and the open dialog's top stand in one frame, in px from the window's top, and how wide the bar is. */
interface DialogPlace {
  readonly barFoot: number
  readonly barWidth: number
  readonly dialogTop: number
}

/**
 * Scrolls the page's scrolling area to a place and reads where the sample bar's foot and the dialog's top stand in the
 * first frame after it: the frame whose scroll event tells the dialog that the bar has moved, and the first that draws
 * the bar at its new place. Its animation frame callback runs after that event and before the frame is drawn, so a
 * dialog that follows the bar in the event's own task stands under the bar's foot here, and a dialog that follows it in
 * a later task still stands where it stood.
 *
 * @param page - The page, with its dialog open.
 * @param scrollTop - Where the scrolling area is scrolled to, in px.
 * @returns What that frame draws.
 * @throws When the page has no sample bar, dialog or scrolling area, which is a mistake of the test.
 */
async function placeInFrameAfterScrollTo(
  page: Page,
  scrollTop: number,
): Promise<DialogPlace> {
  return page.evaluate(async (target) => {
    const bar = document.querySelector('[role="status"]')?.parentElement ?? null
    const dialog = document.querySelector('[role="dialog"]')
    const scroller = document.querySelector('main')
    // A page without the three parts is a mistake of the test
    if (bar === null || dialog === null || scroller === null) {
      throw new Error('The page has no sample bar, dialog or scrolling area.')
    }
    scroller.scrollTop = target
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
    const barBox = bar.getBoundingClientRect()
    return {
      barFoot: barBox.bottom,
      barWidth: barBox.width,
      dialogTop: dialog.getBoundingClientRect().top,
    }
  }, scrollTop)
}

/**
 * Reads, from now on, where the sample bar's foot and the dialog's top stand each time the bar changes its size. The
 * reading comes from a resize observer made after the dialog's own, which runs after the dialog's in the same frame and
 * is the last script before the frame is drawn: each reading is what a frame draws.
 *
 * @param page - The page, with its dialog open.
 * @returns The readings, which grow each time the bar changes its size.
 * @throws When the page has no sample bar or dialog, which is a mistake of the test.
 */
async function watchPlaceAtEachResizeOfBar(
  page: Page,
): Promise<JSHandle<DialogPlace[]>> {
  return page.evaluateHandle(() => {
    const bar = document.querySelector('[role="status"]')?.parentElement ?? null
    const dialog = document.querySelector('[role="dialog"]')
    // A page without the two parts is a mistake of the test
    if (bar === null || dialog === null) {
      throw new Error('The page has no sample bar or dialog.')
    }
    const readings: DialogPlace[] = []
    new ResizeObserver(() => {
      const barBox = bar.getBoundingClientRect()
      readings.push({
        barFoot: barBox.bottom,
        barWidth: barBox.width,
        dialogTop: dialog.getBoundingClientRect().top,
      })
    }).observe(bar)
    return readings
  })
}

/**
 * Waits for the first reading of {@link watchPlaceAtEachResizeOfBar} taken once the bar is drawn at a phone's width in
 * portrait (358px between the page's sides of 16px), and returns it: what the first frame after the turn draws.
 *
 * @param readings - The readings of the bar's resizes.
 * @returns The first reading at a phone's width.
 * @throws When no such reading is found, which the wait before it rules out.
 */
async function firstReadingAtPhoneWidth(
  readings: JSHandle<DialogPlace[]>,
): Promise<DialogPlace> {
  await expect
    .poll(async () =>
      (await readings.jsonValue()).some(({ barWidth }) => barWidth < 390),
    )
    .toBe(true)
  const turned = (await readings.jsonValue()).find(
    ({ barWidth }) => barWidth < 390,
  )
  // The wait above found it, so a missing reading is a mistake of the test
  if (turned === undefined) {
    throw new Error("No reading was taken at a phone's width.")
  }
  return turned
}

/**
 * Opens the variant that is the dialog of choices itself, which arrives with its dialog open and the page at its top: no
 * press, so nothing has scrolled the page.
 *
 * @param page - The page.
 * @param size - The window.
 */
async function openPreferenceDialogAtTop(
  page: Page,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize(size)
  await page.goto(
    '/specimens/cookie-consent-banner--preference-dialog?state=open',
  )
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.getByRole('dialog')).toBeVisible()
}

/**
 * Builds a page of the parts the dialog's place depends on and nothing else: a scrolling area whose first part is a bar
 * with a sentence that wraps on a phone, and a tall dialog fixed over it, placed 8px under the bar's foot when the page
 * loads. Its one fault: when the bar moves or changes its size, the dialog follows one task later, as a state that a
 * browser's callback sets and React draws in a task of its own, so the frame that draws the bar's new place draws the
 * dialog at its old one.
 *
 * @param page - The page.
 */
async function openPageWhoseDialogFollowsTheBarLate(page: Page): Promise<void> {
  // The viewport line makes the layout viewport the window's own on a phone's engine
  await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
    html, body { margin: 0; }
    main { height: 100vh; overflow-y: auto; }
    .bar { margin: 16px; font: 13px/1.4 sans-serif; }
    .shop { height: 2000px; }
    [role="dialog"] { position: fixed; inset: 16px; background: white; }
  </style></head><body><main><div class="bar"><p role="status">Cookie answer: none yet. Only necessary storage runs, and an answer of either kind takes one press in this sample.</p></div><div class="shop"></div></main>
  <div aria-label="Manage cookies" role="dialog"></div>
  <script>
    const bar = document.querySelector('.bar');
    const dialog = document.querySelector('[role="dialog"]');
    const place = () => { dialog.style.top = Math.max(16, Math.ceil(bar.getBoundingClientRect().bottom) + 8) + 'px'; };
    const placeLate = () => { setTimeout(place, 0); };
    place();
    new ResizeObserver(placeLate).observe(bar);
    document.addEventListener('scroll', placeLate, { capture: true, passive: true });
  </script></body></html>`)
}

test('preference-dialog at 390 px draws its dialog under the bar in the very frame that scrolls the bar back into the window', async ({
  page,
}) => {
  // Arrange
  await openPreferenceDialogAtTop(page, { width: 390, height: 844 })
  await placeInFrameAfterScrollTo(page, 400)
  // The bar has left the window, and the dialog stands at the window's edge, where the bar comes back
  await expect
    .poll(async () =>
      page
        .getByRole('dialog')
        .evaluate((dialog) => dialog.getBoundingClientRect().top),
    )
    .toBe(16)

  // Act
  const back = await placeInFrameAfterScrollTo(page, 0)

  // Assert
  expect(back.barFoot).toBeGreaterThan(16)
  expect(back.dialogTop - back.barFoot).toBeGreaterThanOrEqual(8)
})

test('preference-dialog draws its dialog under the bar in the very frame that shows a phone turned from landscape to portrait, whose bar wraps taller', async ({
  page,
}) => {
  // Arrange
  await openPreferenceDialogAtTop(page, { width: 844, height: 390 })
  const landscapeTop = await page
    .getByRole('dialog')
    .evaluate((dialog) => dialog.getBoundingClientRect().top)
  const readings = await watchPlaceAtEachResizeOfBar(page)

  // Act
  await page.setViewportSize({ width: 390, height: 844 })
  const turned = await firstReadingAtPhoneWidth(readings)

  // Assert
  // The place the dialog had would cover the foot of the taller bar, so that frame had to move it
  expect(landscapeTop).toBeLessThan(turned.barFoot)
  expect(turned.dialogTop - turned.barFoot).toBeGreaterThanOrEqual(8)
})

test('the frame read after a scroll finds a dialog that follows the bar one task late still over the bar, so the read cannot pass a dialog not yet placed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openPageWhoseDialogFollowsTheBarLate(page)
  await placeInFrameAfterScrollTo(page, 400)
  await expect
    .poll(async () =>
      page
        .getByRole('dialog')
        .evaluate((dialog) => dialog.getBoundingClientRect().top),
    )
    .toBe(16)

  // Act
  const back = await placeInFrameAfterScrollTo(page, 0)

  // Assert
  expect(back.dialogTop).toBe(16)
  expect(back.barFoot).toBeGreaterThan(back.dialogTop)
})

test('the frame read after a turn finds a dialog that follows the bar one task late still over the taller bar, so the read cannot pass a dialog not yet placed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 844, height: 390 })
  await openPageWhoseDialogFollowsTheBarLate(page)
  const landscapeTop = await page
    .getByRole('dialog')
    .evaluate((dialog) => dialog.getBoundingClientRect().top)
  const readings = await watchPlaceAtEachResizeOfBar(page)

  // Act
  await page.setViewportSize({ width: 390, height: 844 })
  const turned = await firstReadingAtPhoneWidth(readings)

  // Assert
  expect(turned.dialogTop).toBe(landscapeTop)
  expect(turned.barFoot).toBeGreaterThan(landscapeTop)
})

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

/**
 * Presses a button of the page from inside the page, in the task of the caller's choosing.
 *
 * @param page - The page.
 * @param pattern - The accessible name of the button, as a pattern of its words.
 * @throws When the page has no such button, which is a mistake of the test.
 */
async function pressButtonNamed(page: Page, pattern: string): Promise<void> {
  await page.evaluate((words) => {
    const matcher = new RegExp(words, 'u')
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
      throw new Error(`The page has no button named ${words}.`)
    }
    button.click()
  }, pattern)
}

/**
 * Counts the looks, across the pictures of a film, in which a layer is part way between gone and whole.
 *
 * @param pictures - The pictures of a film of the layer's transitions.
 * @returns How many looks have an opacity strictly between 0.02 and 0.98.
 */
function partwayLooksOf(
  pictures: readonly (readonly { readonly opacity: number }[])[],
): number {
  return pictures
    .flat()
    .filter((look) => look.opacity > 0.02 && look.opacity < 0.98).length
}

// A first layer leaves as it comes: it fades over about 200 ms and is then taken away, and it fades back in. The page's clock
// is held and turned by the test, and each fade is read on its own timeline ({@link filmOfTransitionsWhile}): a loaded runner
// stalls for a few hundred milliseconds around a press, and a count of the frames it drew is a count of the stall.
for (const slug of NOTICE_SLUGS) {
  test(`${slug} fades its first layer out over about 200 ms after an answer and in again when Cookie settings brings it back, never in one frame`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.clock.install()
    await page.goto(`/specimens/cookie-consent-banner--${slug}?state=open`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const layer = page.getByRole('region', { name: 'Cookie notice' })
    await expect(layer).toBeVisible()
    await page.clock.pauseAt(Date.now() + 1_000)
    const region = '[aria-label="Cookie notice"]'

    // Act
    // The answer: the layer fades, and its timer (200 ms) has not run, so the layer still stands when the film is taken
    const leaving = await filmOfTransitionsWhile(
      page,
      region,
      async () => {
        await pressButtonNamed(
          page,
          '^(Accept|Accept all|Accept all cookies|OK)$',
        )
      },
      { isClockHeld: true },
    )
    const standsBeforeItsTime = await layer.count()
    await page.clock.runFor(150)
    const standsAt150 = await layer.count()
    await page.clock.runFor(170)
    // By 320 ms the timer has run and the layer is gone
    await expect(layer).toHaveCount(0)
    // Cookie settings brings it back: it is drawn out of its place for one frame, and the frame comes with the next turn
    const returning = await filmOfTransitionsWhile(
      page,
      region,
      async () => {
        await pressButtonNamed(page, '^Cookie settings$')
        await page.clock.runFor(16)
      },
      { isClockHeld: true },
    )

    // Assert
    expect(leaving[0]?.[0]?.opacity).toBeGreaterThan(0.9)
    expect(partwayLooksOf(leaving)).toBeGreaterThanOrEqual(2)
    // The layer is taken away when its timer has run: not before 150 ms, and by 320 ms
    expect(standsBeforeItsTime).toBe(1)
    expect(standsAt150).toBe(1)
    expect(returning.flat()[0]?.opacity).toBeLessThan(0.5)
    expect(partwayLooksOf(returning)).toBeGreaterThanOrEqual(2)
    expect(returning.at(-1)?.[0]?.opacity).toBe(1)
  })
}

// A first layer enters and leaves on the curve of a fade, ease-out, as the banner strip does, and not on Tailwind's
// default ease-in-out, which starts slowly where an entrance should be quick
for (const slug of NOTICE_SLUGS) {
  test(`${slug} fades and rises its first layer on ease-out over 200 ms`, async ({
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

    // Act
    const motion = await page
      .getByRole('region', { name: 'Cookie notice' })
      .evaluate((layer) => {
        const style = getComputedStyle(layer)
        return {
          property: style.transitionProperty,
          duration: style.transitionDuration,
          curve: style.transitionTimingFunction,
        }
      })

    // Assert
    expect(motion).toEqual({
      property: 'opacity, translate',
      duration: '0.2s',
      curve: 'cubic-bezier(0, 0, 0.2, 1)',
    })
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
  // The dialog is taken away once its fade has ended: the film holds the fade, and lets it end when it has been read
  const leaving = await filmOfTransitionsWhile(
    page,
    '[role="dialog"]',
    async () => {
      await pressButtonNamed(page, '^Decline$')
    },
  )

  // Assert
  // A fade of about 200 ms has three pictures part way between whole and gone at 40 ms steps, where one of 120 ms or less has two
  expect(partwayLooksOf(leaving)).toBeGreaterThanOrEqual(3)
  await expect(page.getByRole('dialog')).toBeHidden()
})
