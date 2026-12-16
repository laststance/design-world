import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * Verifies the two `<details>` classes of fault (`DESIGN.md`, "Motion and place in a specimen" and "Specimens:
 * feedback, motion and states"):
 * 1. Static specimens that open a popup, menu or choice list (`#369`, and the HUD panel's settings surfaces of `#496`)
 *    use the Popover API instead of `<details>`, so Enter opens them, Escape closes them with focus back on the
 *    trigger, also in the entry page's stage, and picking an action closes where the pattern closes on a pick.
 * 2. Static specimens with an interactive `<details>` (`#285`) fold over 200ms on `no-preference` and in one step
 *    under `reduce`, and draw no line of their body under the box at any moment of the fold (`#588`).
 */

/**
 * Opens a specimen page at a given viewport and motion preference and waits for it to be ready.
 *
 * @param page - The browser page.
 * @param slug - The specimen slug after `/specimens/`.
 * @param viewport - The window size in pixels.
 * @param reducedMotion - Whether reduced motion is active.
 */
async function openSpecimen(
  page: Page,
  slug: string,
  viewport: { readonly width: number; readonly height: number },
  reducedMotion: 'no-preference' | 'reduce',
): Promise<void> {
  await page.emulateMedia({ reducedMotion })
  await page.setViewportSize(viewport)
  await page.goto(`/specimens/${slug}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Samples the bounding-box height of a `<details>` element across animation frames while it opens.
 *
 * @param details - The `<details>` locator to measure.
 * @param frameCount - How many animation frames to record.
 * @returns The rounded height on each sampled frame.
 */
async function sampleHeightsWhileOpening(
  details: Locator,
  frameCount: number,
): Promise<number[]> {
  return details.evaluate(async (element, frames) => {
    const heights: number[] = []
    const summary = element.querySelector('summary')
    // Record height before the press
    heights.push(Math.round(element.getBoundingClientRect().height))
    summary?.click()
    // Sample each subsequent animation frame
    for (let index = 0; index < frames; index += 1) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
      heights.push(Math.round(element.getBoundingClientRect().height))
    }
    return heights
  }, frameCount)
}

test('popover--states opens by Enter, closes on Escape with focus back on the button, and closes on Done (#369)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'popover--states',
    { width: 1280, height: 800 },
    'reduce',
  )
  const trigger = page.locator('button[popovertarget="pop-closed"]').first()
  const popover = page.locator('#pop-closed')
  const doneButton = popover.getByRole('button', { name: 'Done' })

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')
  const openedByEnter = await popover.isVisible()
  await page.keyboard.press('Escape')
  const closedByEscape = !(await popover.isVisible())
  const focusBackAfterEscape = await trigger.evaluate(
    (element) => document.activeElement === element,
  )
  await page.keyboard.press('Enter')
  const reopened = await popover.isVisible()
  await doneButton.click()
  const closedByDone = !(await popover.isVisible())

  // Assert
  expect(openedByEnter).toBe(true)
  expect(closedByEscape).toBe(true)
  expect(focusBackAfterEscape).toBe(true)
  expect(reopened).toBe(true)
  expect(closedByDone).toBe(true)
})

test('multi-select--states opens by Enter, stays open on a pick, and closes on Escape with focus back on the button (#369)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'multi-select--states',
    { width: 1280, height: 800 },
    'reduce',
  )
  const trigger = page.locator('button[popovertarget="ms-list"]')
  const list = page.locator('#ms-list')
  const billingCheckbox = list.locator('input[type="checkbox"][value="b"]')

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')
  const openedByEnter = await list.isVisible()
  await billingCheckbox.focus()
  await page.keyboard.press('Space')
  const checkedAfterPick = await billingCheckbox.isChecked()
  const stayedOpenAfterPick = await list.isVisible()
  await page.keyboard.press('Escape')
  const closedByEscape = !(await list.isVisible())
  const focusBackAfterEscape = await trigger.evaluate(
    (element) => document.activeElement === element,
  )

  // Assert
  expect(openedByEnter).toBe(true)
  expect(checkedAfterPick).toBe(true)
  expect(stayedOpenAfterPick).toBe(true)
  expect(closedByEscape).toBe(true)
  expect(focusBackAfterEscape).toBe(true)
})

test('sidebar-layout--states phone menu opens by Enter, closes on Escape with focus back on Menu, and closes on a pick (#369)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'sidebar-layout--states',
    { width: 390, height: 844 },
    'reduce',
  )
  const trigger = page.locator('button[popovertarget="sb-drawer"]').first()
  const panel = page.locator('#sb-drawer')
  const projectsButton = panel.getByRole('button', { name: 'Projects' })

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')
  const openedByEnter = await panel.isVisible()
  await page.keyboard.press('Escape')
  const closedByEscape = !(await panel.isVisible())
  const focusBackAfterEscape = await trigger.evaluate(
    (element) => document.activeElement === element,
  )
  await page.keyboard.press('Enter')
  const reopened = await panel.isVisible()
  await projectsButton.click()
  const closedByPick = !(await panel.isVisible())

  // Assert
  expect(openedByEnter).toBe(true)
  expect(closedByEscape).toBe(true)
  expect(focusBackAfterEscape).toBe(true)
  expect(reopened).toBe(true)
  expect(closedByPick).toBe(true)
})

/** The HUD panel's three variants whose settings float over the bar as a popover, with the surface each one opens. */
const HUD_SURFACES = [
  { variant: 'card', surface: 'Settings card' },
  { variant: 'menu', surface: 'Settings menu' },
  { variant: 'panel', surface: 'Settings panel' },
] as const

// One test for each of the three HUD surfaces
for (const { variant, surface } of HUD_SURFACES) {
  test(`hud-panel--settings-${variant} opens its ${surface.toLowerCase()} by Enter and folds it on Escape, from its button and from inside it, with the focus back on the button, and on a press outside (#496)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(
      page,
      `hud-panel--settings-${variant}`,
      { width: 1280, height: 900 },
      'reduce',
    )
    const rest = page.locator('.cell.wide')
    const button = rest.getByRole('button', { name: 'Settings', exact: true })
    const settings = rest.getByRole('group', { name: surface })
    const found: string[] = []

    // Act
    found.push(`arrived ${(await settings.isVisible()) ? 'open' : 'folded'}`)
    await button.focus()
    await page.keyboard.press('Enter')
    found.push(`Enter ${(await settings.isVisible()) ? 'open' : 'folded'}`)
    await page.keyboard.press('Escape')
    found.push(
      `Escape on the button ${(await settings.isVisible()) ? 'open' : 'folded'}, button focused ${String(await button.evaluate((element) => document.activeElement === element))}`,
    )
    await page.keyboard.press('Enter')
    await settings.locator('input').first().focus()
    await page.keyboard.press('Escape')
    found.push(
      `Escape inside ${(await settings.isVisible()) ? 'open' : 'folded'}, button focused ${String(await button.evaluate((element) => document.activeElement === element))}`,
    )
    await button.click()
    // A press on the surface's first label: a switch row, a check item or a section tab
    await settings.locator('label').first().click()
    found.push(
      `a press inside ${(await settings.isVisible()) ? 'open' : 'folded'}`,
    )
    // The surface stands over the page above the bar, the Rest heading too: the press outside it lands on the bar's state
    await rest.locator('.hudbar .chip').click()
    found.push(
      `a press outside ${(await settings.isVisible()) ? 'open' : 'folded'}`,
    )

    // Assert
    expect(found).toEqual([
      'arrived folded',
      'Enter open',
      'Escape on the button folded, button focused true',
      'Escape inside folded, button focused true',
      'a press inside open',
      'a press outside folded',
    ])
  })
}

test('on a phone a tap on the settings button opens the HUD card, a tap on a switch in it keeps it open, and a tap outside folds it (#496)', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await page.goto('/specimens/hud-panel--settings-card')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const rest = page.locator('.cell.wide')
  const card = rest.getByRole('group', { name: 'Settings card' })
  const found: string[] = []

  // Act
  await rest.getByRole('button', { name: 'Settings', exact: true }).tap()
  found.push(`tap on Settings ${(await card.isVisible()) ? 'open' : 'folded'}`)
  await card.getByRole('switch', { name: 'Fold long lines' }).tap()
  found.push(`tap on a switch ${(await card.isVisible()) ? 'open' : 'folded'}`)
  // The card stands over the page above the bar, the Rest heading too: the tap outside it lands on the bar's state
  await rest.locator('.hudbar .chip').tap()
  found.push(`tap outside ${(await card.isVisible()) ? 'open' : 'folded'}`)
  await context.close()

  // Assert
  expect(found).toEqual([
    'tap on Settings open',
    'tap on a switch open',
    'tap outside folded',
  ])
})

test("in the entry page's stage, Escape folds the HUD card and the reader stays in the specimen on its settings button; the next Escape leaves the specimen (#496)", async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(
    '/atlas/components/hud-panel?variant=hud-panel--settings-card',
  )
  const frame = page.frameLocator('iframe.stage-frame')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  await operate.focus()
  await page.keyboard.press('Enter')
  const button = frame
    .locator('.cell.wide')
    .getByRole('button', { name: 'Settings', exact: true })
  const card = frame.getByRole('group', { name: 'Settings card' })

  // Act
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')

  // Assert
  await expect(card).toBeHidden()
  await expect(button).toBeFocused()
  await expect(page.locator('iframe.stage-frame')).not.toHaveAttribute(
    'inert',
    '',
  )

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(operate).toBeFocused()
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

/** The moments of a fold at which the strip under its box is read, as shares of its length: its first frame, three between and its last. */
const FOLD_MOMENTS = [0, 0.25, 0.5, 0.75, 0.995] as const

/**
 * How long a held fold lasts, in seconds: so long that it does not move while its height is read and the strip is taken,
 * however slowly a runner draws. A fold held for 100 s still ran: on iPhone the runner drew a frame in about 140ms, and
 * in the 0.3s from the fold's start to the read its `ease-out` had opened the comment thread 0.64 to 0.84px (#779).
 */
const HELD_FOLD_S = 100_000

/**
 * Takes the strip of the page under a `<details>` box at one moment of an open or a close: from 2px under the box, so
 * that the box's own edge stays out of it, and `stripPx` tall.
 *
 * It exists because the fold's transition is on no list of the page's animations (`document.getAnimations()` holds no
 * transition of `::details-content` in the three engines), so it cannot be held on its timeline as
 * `transition-film.ts` holds a fade. Each moment is reached instead by giving the fold's own transitions the length of
 * {@link HELD_FOLD_S} and a delay of minus that share of it, so that the fold starts at that moment and stands still while
 * the strip is taken; each transition keeps its own property and its own curve. The fold is first set to where the open or the
 * close starts with no transition.
 *
 * @param page - The specimen page.
 * @param selector - Selects the `<details>`.
 * @param isOpening - Whether the moment is one of an open; else of a close.
 * @param moment - The share of the fold's length that has passed, from 0 to 1.
 * @param stripPx - The strip's height, which stops short of what stands next under the box.
 * @returns The strip as a PNG, and the box's height in pixels as the browser lays it out, read on the frame the strip shows.
 */
async function stripUnderTheBoxAt(
  page: Page,
  selector: string,
  isOpening: boolean,
  moment: number,
  stripPx: number,
): Promise<{ strip: Buffer; height: number }> {
  const box = await page.evaluate(
    async ({ detailsSelector, opening, delayS, heldS }) => {
      const nextFrame = async (): Promise<void> =>
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      const details = document.querySelector(detailsSelector)
      // A selector that finds no `<details>` leaves nothing to fold
      if (!(details instanceof HTMLDetailsElement)) {
        throw new Error(`no <details> at ${detailsSelector}`)
      }
      const timing =
        document.querySelector('#held-fold') ?? document.createElement('style')
      timing.id = 'held-fold'
      document.head.append(timing)
      timing.textContent =
        'details::details-content { transition: none !important; }'
      details.open = !opening
      await nextFrame()
      await nextFrame()
      timing.textContent = `details::details-content { transition-duration: ${String(heldS)}s !important; transition-delay: -${String(delayS)}s !important; }`
      await nextFrame()
      details.open = opening
      await nextFrame()
      await nextFrame()
      const { left, bottom, width, height } = details.getBoundingClientRect()
      return { left, bottom, width, height }
    },
    {
      detailsSelector: selector,
      opening: isOpening,
      delayS: moment * HELD_FOLD_S,
      heldS: HELD_FOLD_S,
    },
  )
  const strip = await page.screenshot({
    clip: {
      x: Math.ceil(box.left) + 2,
      y: Math.ceil(box.bottom) + 2,
      width: Math.floor(box.width) - 4,
      height: stripPx,
    },
  })
  return { strip, height: box.height }
}

/** The folds whose body has padding or text at its top, which the shared fold drew under the closed box (#588). */
const FOLDS_WITH_A_BODY_AT_THEIR_TOP = [
  {
    slug: 'disclosure--states',
    selector: '.cell.wide details.disc',
    stripPx: 12,
  },
  { slug: 'comment--thread', selector: '#cm-fold-closed', stripPx: 8 },
] as const

// One test for each fold whose body the shared fold drew under its box
for (const { slug, selector, stripPx } of FOLDS_WITH_A_BODY_AT_THEIR_TOP) {
  test(`${slug} draws no line of its body under the box at any moment of an open or a close, and its box starts and ends at its closed height (#588)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(
      page,
      slug,
      { width: 1280, height: 800 },
      'no-preference',
    )
    const details = page.locator(selector)
    const closedBox = await details.evaluate((element) => {
      // The fold stands in the middle of the window, so that the strip under it is in the picture while it opens
      element.scrollIntoView({ block: 'center' })
      const { left, bottom, width, height } = element.getBoundingClientRect()
      return { left, bottom, width, height }
    })
    const atRest = await page.screenshot({
      clip: {
        x: Math.ceil(closedBox.left) + 2,
        y: Math.ceil(closedBox.bottom) + 2,
        width: Math.floor(closedBox.width) - 4,
        height: stripPx,
      },
    })
    const underTheBox: string[] = []
    const heightAt = new Map<string, number>()

    // Act
    for (const isOpening of [true, false]) {
      // Each moment of the open, then of the close
      for (const moment of FOLD_MOMENTS) {
        const { strip, height } = await stripUnderTheBoxAt(
          page,
          selector,
          isOpening,
          moment,
          stripPx,
        )
        const at = `${isOpening ? 'open' : 'close'} at ${String(moment)}`
        heightAt.set(at, height)
        underTheBox.push(
          `${at}: ${strip.equals(atRest) ? 'as under the closed box' : 'drawn under the box'}`,
        )
      }
    }

    // Assert
    expect(underTheBox).toEqual([
      'open at 0: as under the closed box',
      'open at 0.25: as under the closed box',
      'open at 0.5: as under the closed box',
      'open at 0.75: as under the closed box',
      'open at 0.995: as under the closed box',
      'close at 0: as under the closed box',
      'close at 0.25: as under the closed box',
      'close at 0.5: as under the closed box',
      'close at 0.75: as under the closed box',
      'close at 0.995: as under the closed box',
    ])
    // The open starts, and the close ends, at the closed box's height, as the browser lays it out: within half a pixel,
    // so that a fold that starts a whole pixel open fails
    expect(
      Math.abs((heightAt.get('open at 0') ?? 0) - closedBox.height),
    ).toBeLessThan(0.5)
    expect(
      Math.abs((heightAt.get('close at 0.995') ?? 0) - closedBox.height),
    ).toBeLessThan(0.5)
  })
}

/**
 * Reads, at one moment of an open or a close, how far the foot of a `<details>` box stands under the foot of its body
 * as the reader sees it: the body's own foot, or the box's inner foot where the box cuts the body. A fold whose body
 * keeps up with its box stands this far apart at every moment as it does at rest; a body stretched to its grid track
 * stands at the square of the track's share and leaves an empty band under it (#679: up to 172px in the job log).
 *
 * The moment is held as {@link stripUnderTheBoxAt} holds it: the fold's transitions take {@link HELD_FOLD_S}, started that
 * share in.
 *
 * @param page - The specimen page.
 * @param selector - Selects the `<details>`.
 * @param bodySelector - Selects the body inside it, whose foot is read.
 * @param isOpening - Whether the moment is one of an open; else of a close.
 * @param moment - The share of the fold's length that has passed, from 0 to 1.
 * @returns The box's foot less the body's seen foot, in whole pixels.
 */
async function bandUnderTheBodyAt(
  page: Page,
  selector: string,
  bodySelector: string,
  isOpening: boolean,
  moment: number,
): Promise<number> {
  return page.evaluate(
    async ({ detailsSelector, body, opening, delayS, heldS }) => {
      const nextFrame = async (): Promise<void> =>
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      const details = document.querySelector(detailsSelector)
      const log = details?.querySelector(body)
      // A selector that finds no `<details>` or no body leaves nothing to read
      if (!(details instanceof HTMLDetailsElement) || !log) {
        throw new Error(`no <details> with ${body} at ${detailsSelector}`)
      }
      const timing =
        document.querySelector('#held-fold') ?? document.createElement('style')
      timing.id = 'held-fold'
      document.head.append(timing)
      timing.textContent =
        'details::details-content { transition: none !important; }'
      details.open = !opening
      await nextFrame()
      await nextFrame()
      timing.textContent = `details::details-content { transition-duration: ${String(heldS)}s !important; transition-delay: -${String(delayS)}s !important; }`
      await nextFrame()
      details.open = opening
      await nextFrame()
      await nextFrame()
      const style = getComputedStyle(details)
      const boxFoot = details.getBoundingClientRect().bottom
      const innerFoot =
        boxFoot -
        parseFloat(style.paddingBottom) -
        parseFloat(style.borderBottomWidth)
      return Math.round(
        boxFoot - Math.min(log.getBoundingClientRect().bottom, innerFoot),
      )
    },
    {
      detailsSelector: selector,
      body: bodySelector,
      opening: isOpening,
      delayS: moment * HELD_FOLD_S,
      heldS: HELD_FOLD_S,
    },
  )
}

// The phone's width, where the log is tallest, and a laptop's
for (const width of [390, 1280]) {
  // An open and a close, each a test of its own, each moment of it set up from the step at rest: the two in one test
  // took up to 23.0 s of its 30 s on CI's iPhone at 1280 px (#1061)
  for (const { fold, isOpening, expected } of [
    {
      fold: 'an open',
      isOpening: true,
      expected: [
        'open at 0: 5px, as under the closed box',
        'open at 0.25: 5px, as under the closed box',
        'open at 0.5: 5px, as under the closed box',
        'open at 0.75: 5px, as under the closed box',
        'open at 0.995: 5px, as under the closed box',
      ],
    },
    {
      fold: 'a close',
      isOpening: false,
      expected: [
        'close at 0: 5px, as under the closed box',
        'close at 0.25: 5px, as under the closed box',
        'close at 0.5: 5px, as under the closed box',
        'close at 0.75: 5px, as under the closed box',
        'close at 0.995: 5px, as under the closed box',
      ],
    },
  ]) {
    test(`code-block--job-log-with-digest folds the log of its open step with the step's box, cut at the box's foot at every moment of ${fold}, at ${String(width)} px (#679)`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(
        page,
        'code-block--job-log-with-digest',
        // Tall enough that the open step and the strip under it stand in the window at 390px, where the log is 704px tall
        { width, height: 1100 },
        'no-preference',
      )
      const step = '.steps > details.step:nth-child(2)'
      // The step arrives open: it is closed at once, and the strip under its closed box is the strip every moment keeps
      const closedBox = await page.locator(step).evaluate(async (element) => {
        // The selector names the step's `<details>`
        if (!(element instanceof HTMLDetailsElement)) {
          throw new Error('the step is no <details>')
        }
        const timing = document.createElement('style')
        timing.textContent =
          'details::details-content { transition: none !important; }'
        document.head.append(timing)
        element.open = false
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        })
        timing.remove()
        const { left, bottom, width } = element.getBoundingClientRect()
        return { left, bottom, width }
      })
      // The steps stand 8px apart: the strip keeps 2px off the next step, whose place the fold moves by a fraction of a pixel
      const stripPx = 4
      const atRest = await page.screenshot({
        clip: {
          x: Math.ceil(closedBox.left) + 2,
          y: Math.ceil(closedBox.bottom) + 2,
          width: Math.floor(closedBox.width) - 4,
          height: stripPx,
        },
      })
      const moments: string[] = []

      // Act
      // Each moment of the fold
      for (const moment of FOLD_MOMENTS) {
        const band = await bandUnderTheBodyAt(
          page,
          step,
          '.log',
          isOpening,
          moment,
        )
        const { strip } = await stripUnderTheBoxAt(
          page,
          step,
          isOpening,
          moment,
          stripPx,
        )
        moments.push(
          `${isOpening ? 'open' : 'close'} at ${String(moment)}: ${String(band)}px, ${strip.equals(atRest) ? 'as under the closed box' : 'drawn under the box'}`,
        )
      }

      // Assert
      // The step's padding and border are all that stand under its log (4px and 1px), and nothing of the log is under the box
      expect(moments).toEqual(expected)
    })
  }
}

test('disclosure--states names each fold right: a press on the Collapsed and the Expanded pictures changes neither, and the fold under Try it opens (#588)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'disclosure--states',
    { width: 1280, height: 800 },
    'reduce',
  )
  const foldUnder = (heading: string): Locator =>
    page
      .locator('.cell')
      .filter({
        has: page.getByRole('heading', { name: heading, exact: true }),
      })
      .locator('details')
  const pressAtItsSummary = async (details: Locator): Promise<void> => {
    const box = await details.locator('summary').boundingBox()
    await page.mouse.click(
      (box?.x ?? 0) + (box?.width ?? 0) / 2,
      (box?.y ?? 0) + (box?.height ?? 0) / 2,
    )
  }
  const isOpen = async (details: Locator): Promise<boolean> =>
    details.evaluate(
      (element) => element instanceof HTMLDetailsElement && element.open,
    )

  // Act
  await pressAtItsSummary(foldUnder('Collapsed (held on)'))
  await pressAtItsSummary(foldUnder('Expanded (held on)'))
  await pressAtItsSummary(foldUnder('Try it'))

  // Assert
  expect(await isOpen(foldUnder('Collapsed (held on)'))).toBe(false)
  expect(await isOpen(foldUnder('Expanded (held on)'))).toBe(true)
  expect(await isOpen(foldUnder('Try it'))).toBe(true)
})

test('disclosure--states folds smoothly over 200ms on no-preference and opens in one step under reduce (#285)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'disclosure--states',
    { width: 1280, height: 800 },
    'no-preference',
  )
  const details = page.locator('details.disc:not([open])').first()
  // Slow the fold to 1.5s so even a loaded runner captures intermediate heights across frames
  await page.addStyleTag({
    content: `@media (prefers-reduced-motion: no-preference) {
      details::details-content { transition: grid-template-rows 1500ms linear, content-visibility 1500ms allow-discrete !important; }
    }`,
  })

  // Act
  const motionFrames = await sampleHeightsWhileOpening(details, 8)
  await openSpecimen(
    page,
    'disclosure--states',
    { width: 1280, height: 800 },
    'reduce',
  )
  const reducedDetails = page.locator('details.disc:not([open])').first()
  const reducedFrames = await sampleHeightsWhileOpening(reducedDetails, 3)

  // Assert
  const closedHeight = motionFrames[0] ?? 0
  const maxMotionHeight = Math.max(...motionFrames)
  const reducedOpenedHeight = reducedFrames[1] ?? 0
  const reducedFinalHeight = reducedFrames.at(-1) ?? 0
  // Under no-preference, height grows across frames while still below its full open height
  expect(maxMotionHeight).toBeGreaterThan(closedHeight)
  expect(maxMotionHeight).toBeLessThan(reducedFinalHeight)
  // Under reduce, it reaches full height in one step
  expect(reducedOpenedHeight).toBe(reducedFinalHeight)
  expect(reducedFinalHeight).toBeGreaterThan(reducedFrames[0] ?? 0)
})
