import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

/** The five HUD settings variants, after `hud-panel--settings-`. */
type Variant = 'card' | 'menu' | 'panel' | 'tray' | 'column'

/** The variants whose Rest cell draws the bar with Stop and the transcript button (the column draws a window). */
const BAR_VARIANTS: readonly Variant[] = ['card', 'menu', 'panel', 'tray']

/**
 * The windows a specimen must hold in: the stage's 342 px window, a phone, a tablet and a laptop.
 *
 * Read by the layout tests below.
 */
const WINDOWS: readonly number[] = [342, 390, 768, 1280]

/**
 * Opens one HUD specimen on its own page, in a window of the given width, and waits until it has painted.
 *
 * @param page - The page.
 * @param variant - The variant's name, after `hud-panel--settings-`.
 * @param width - The window's width in px.
 */
async function openSpecimen(
  page: Page,
  variant: Variant,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/hud-panel--settings-${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * The first cell of the page, Rest, which holds the live scene: the bar and what it opens.
 *
 * @param page - The page.
 * @returns The Rest cell.
 */
function restCell(page: Page): Locator {
  return page.locator('.cell.wide')
}

/** The variants whose settings float over the bar as a popover, folded on arrival (issue #496). */
const POPOVER_VARIANTS: readonly Variant[] = ['card', 'menu', 'panel']

/**
 * The control that opens and folds the settings in the Rest cell, whichever way the variant draws it.
 *
 * @param page - The page.
 * @param variant - The variant.
 * @returns The opener: the settings button of the card, menu and panel, the labelled toggle of the tray and the column.
 */
function openerOf(page: Page, variant: Variant): Locator {
  return POPOVER_VARIANTS.includes(variant)
    ? restCell(page).getByRole('button', { name: 'Settings', exact: true })
    : restCell(page).locator('label.tg')
}

/**
 * The live surface of a popover variant's Rest cell: the card, menu or panel that the settings button opens, and not
 * its faint picture.
 *
 * @param page - The page.
 * @returns The popover.
 */
function liveSurface(page: Page): Locator {
  return restCell(page).locator('.surface[popover]')
}

/**
 * Opens the settings of a popover variant with its button, and waits until the surface is on screen.
 *
 * @param page - The page, with a popover variant open.
 */
async function openSettings(page: Page): Promise<void> {
  await restCell(page)
    .getByRole('button', { name: 'Settings', exact: true })
    .click()
  await expect(liveSurface(page)).toBeVisible()
}

/**
 * Puts the focus on a control as a reader who works the keyboard does: after a press of Tab, so that the browser
 * draws the focus ring (`:focus-visible`) on a control that a script focuses. Safari's own Tab skips buttons unless
 * a setting is on, so the test does not count its presses.
 *
 * @param page - The page.
 * @param control - The control to focus.
 */
async function focusByKeyboard(page: Page, control: Locator): Promise<void> {
  await page.keyboard.press('Tab')
  await control.focus()
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

/**
 * Lists the words of the Rest cell's settings that a line break cuts inside: a word whose letters lie on two lines.
 *
 * @param page - The page.
 * @param within - A selector of the part to read, inside the Rest cell.
 * @returns Each broken word, with the width of the box that held its text.
 */
async function brokenWordsIn(page: Page, within: string): Promise<string[]> {
  return restCell(page)
    .locator(within)
    .evaluateAll((parts) => {
      const broken: string[] = []
      // Each part of the settings that was asked for
      for (const part of parts) {
        const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
        // Each run of text inside the part
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const element = node.parentElement
          // A hidden section keeps its room but shows no words
          if (!element || getComputedStyle(element).visibility === 'hidden') {
            continue
          }
          const text = node.textContent ?? ''
          // Each word of the run
          for (const word of text.matchAll(/\S+/gu)) {
            const range = document.createRange()
            range.setStart(node, word.index)
            range.setEnd(node, word.index + word[0].length)
            const lines = new Set(
              [...range.getClientRects()].map((rect) => Math.round(rect.top)),
            )
            // The letters of one word stand on more than one line: the word is cut
            if (lines.size > 1) {
              broken.push(word[0])
            }
          }
        }
      }
      return broken
    })
}

/**
 * Reads the longest `transition-duration` of an element (or of one of its pseudo-elements) in ms.
 *
 * @param page - The page.
 * @param selector - Selects the element; the first match is read.
 * @param pseudo - A pseudo-element (`::before`), or none for the element itself.
 * @returns The longest duration of the element's transitions, in ms; 0 when it has none.
 */
async function transitionMs(
  page: Page,
  selector: string,
  pseudo?: string,
): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((element, pseudoName) => {
      const durations = getComputedStyle(element, pseudoName)
        .transitionDuration.split(',')
        .map((part) => {
          const value = parseFloat(part)
          return part.trim().endsWith('ms') ? value : value * 1000
        })
      return Math.max(...durations)
    }, pseudo)
}

/**
 * Counts the different pictures that a reader of a 25 frames a second film sees of an element while an action runs: the
 * element before the action, one picture for each 40 ms of its longest transition, and the element after it.
 *
 * It reads the transitions' own timeline ({@link filmOfTransitionsWhile}), not the frames the machine drew: a loaded
 * machine stalls for a few hundred milliseconds right after the first frame of a transition, and a film of the frames it
 * drew then holds three pictures of a fade that has seven.
 *
 * @param page - The page.
 * @param selector - Selects the element to watch.
 * @param clickSelector - Selects the control that the page clicks, once the film is on, to start the change.
 * @returns The number of different pictures (opacity, transform and visibility of the element) in the film.
 */
async function distinctFramesOf(
  page: Page,
  selector: string,
  clickSelector: string,
): Promise<number> {
  const pictures = await filmOfTransitionsWhile(page, selector, async () => {
    // The control is clicked in the page, as the script of a reader's click would
    await page.locator(clickSelector).evaluate((control) => {
      // A control that is no element of the page's own cannot be clicked
      if (!(control instanceof HTMLElement)) {
        throw new Error(`${clickSelector} is no HTML element`)
      }
      control.click()
    })
  })
  return new Set(
    pictures.map((picture) =>
      picture
        .map((look) => `${look.opacity}|${look.transform}|${look.visibility}`)
        .join(' '),
    ),
  ).size
}

/**
 * Presses a control at its own point with the mouse, as a reader whose pointer is already there: nothing scrolls first,
 * which a locator's click does in some engines even for a control in view, and which would move the bar from the place
 * the test put it.
 *
 * @param page - The page (a control in the stage's frame is pressed through it, at its place on the page).
 * @param control - The control.
 * @throws When the control has no box to press.
 */
async function pressWhereItStands(page: Page, control: Locator): Promise<void> {
  const box = await control.boundingBox()
  // A control that draws no box cannot be pressed
  if (box === null) {
    throw new Error('The control has no box to press')
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

/** Where the reader has scrolled the bar to before pressing Settings: its foot, its middle, or near its top. */
type BarPlace = 'foot' | 'middle' | 'top'

/**
 * Scrolls a document so that the Rest cell's bar stands at a place of its window, as a reader scrolls to it before a
 * press: 16 px above the window's foot, at its middle, or 40 px under its top.
 *
 * @param document - The `html` element of the specimen's document, on its page or in the stage's frame.
 * @param place - Where the bar is to stand.
 */
async function scrollBarTo(document: Locator, place: BarPlace): Promise<void> {
  await document.evaluate((root, where) => {
    const view = root.ownerDocument.defaultView
    const bar = root
      .querySelector('.cell.wide .stage.rest > .hudbar')
      ?.getBoundingClientRect()
    // A page with no bar has nothing to scroll to
    if (view === null || bar === undefined) {
      throw new Error('No bar in the Rest cell')
    }
    const offsets: Record<string, number> = {
      foot: bar.bottom - view.innerHeight + 16,
      middle: bar.top - view.innerHeight / 2,
      top: bar.top - 40,
    }
    view.scrollBy({ top: offsets[where] ?? 0, behavior: 'instant' })
  }, place)
}

/** A box in its own window's coordinates, with the size of that window: the specimen page's, or the stage frame's. */
interface BoxInWindow {
  readonly top: number
  readonly left: number
  readonly bottom: number
  readonly right: number
  readonly windowWidth: number
  readonly windowHeight: number
}

/**
 * Reads an element's box in the window of its own document, which for a specimen in the stage is the frame's.
 *
 * @param element - The element.
 * @returns Its box and the size of its window, in px.
 */
async function boxInItsWindow(element: Locator): Promise<BoxInWindow> {
  return element.evaluate((node) => {
    const box = node.getBoundingClientRect()
    return {
      top: box.top,
      left: box.left,
      bottom: box.bottom,
      right: box.right,
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
    }
  })
}

/**
 * Tells whether a box lies wholly inside its window, give or take half a pixel of rounding.
 *
 * @param box - The box.
 * @returns Whether no edge of it reaches past the window's.
 */
function isInsideItsWindow(box: BoxInWindow): boolean {
  return (
    box.top >= -0.5 &&
    box.left >= -0.5 &&
    box.bottom <= box.windowHeight + 0.5 &&
    box.right <= box.windowWidth + 0.5
  )
}

/**
 * Names the side of the bar that a surface stands on.
 *
 * @param surface - The surface's box.
 * @param bar - The bar's box.
 * @returns `above the bar`, `below the bar`, or `over the bar` when the two overlap.
 */
function sideOfBar(surface: BoxInWindow, bar: BoxInWindow): string {
  // A surface whose foot is at or above the bar's top stands above it
  if (surface.bottom <= bar.top + 0.5) {
    return 'above the bar'
  }
  // One whose head is at or below the bar's foot stands below it
  if (surface.top >= bar.bottom - 0.5) {
    return 'below the bar'
  }
  return 'over the bar'
}

/**
 * Says where the open surface of a popover variant stands: inside its window or past an edge of it, and on which side
 * of the bar.
 *
 * @param root - The `html` element of the specimen's document, on its page or in the stage's frame.
 * @returns For example `inside the window, above the bar`.
 */
async function placeOfSurface(root: Locator): Promise<string> {
  const surface = await boxInItsWindow(
    root.locator('.cell.wide .surface[popover]'),
  )
  const bar = await boxInItsWindow(
    root.locator('.cell.wide .stage.rest > .hudbar'),
  )
  return `${isInsideItsWindow(surface) ? 'inside' : 'past an edge of'} the window, ${sideOfBar(surface, bar)}`
}

/**
 * The places of the bar, each with where the surface must stand: above a bar at the window's foot, below a bar near its
 * top, and on either side of a bar in its middle, whichever has more room.
 */
const PLACES: readonly { readonly place: BarPlace; readonly stands: string }[] =
  [
    { place: 'foot', stands: 'inside the window, above the bar' },
    { place: 'middle', stands: 'inside the window, (?:above|below) the bar' },
    { place: 'top', stands: 'inside the window, below the bar' },
  ]

// One test for each popover variant
for (const variant of POPOVER_VARIANTS) {
  test(`the ${variant} variant opens its settings inside the window and off the bar wherever the reader has scrolled the bar, in a 342, 390, 768 and 1280 px window (#573)`, async ({
    page,
  }) => {
    // Arrange
    const found: string[] = []
    // The place is read at rest: an opening surface rises the last 12 px into it
    await page.emulateMedia({ reducedMotion: 'reduce' })

    // Each window the specimen must hold in
    for (const width of WINDOWS) {
      // Each place of the bar
      for (const { place } of PLACES) {
        await openSpecimen(page, variant, width)
        await scrollBarTo(page.locator('html'), place)

        // Act
        await pressWhereItStands(page, openerOf(page, variant))
        await expect(liveSurface(page)).toBeVisible()
        found.push(
          `${String(width)}, bar at ${place}: ${await placeOfSurface(page.locator('html'))}`,
        )
      }
    }

    // Assert
    expect(found).toEqual(
      WINDOWS.flatMap((width) =>
        PLACES.map(({ place, stands }) =>
          expect.stringMatching(
            new RegExp(`^${String(width)}, bar at ${place}: ${stands}$`, 'u'),
          ),
        ),
      ),
    )
  })

  // A phone's stage, a tablet's and a laptop's
  for (const width of [390, 768, 1280]) {
    test(`in the entry page's stage at ${String(width)} px, the ${variant} variant opens its settings inside the stage's window with the bar at its foot and at its top (#573)`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      // A window tall enough to show the whole stage, so that a press inside it scrolls nothing first
      await page.setViewportSize({ width, height: 1100 })
      await page.goto(
        `/atlas/components/hud-panel?variant=hud-panel--settings-${variant}`,
      )
      const operate = page.getByRole('button', {
        name: 'Operate the specimen',
      })
      await expect(operate).toBeAttached()
      await operate.focus()
      await page.keyboard.press('Enter')
      const frame = page.frameLocator('iframe.stage-frame')
      const document = frame.locator('html')
      const button = frame
        .locator('.cell.wide')
        .getByRole('button', { name: 'Settings', exact: true })
      const surface = frame.locator('.cell.wide .surface[popover]')
      const found: string[] = []

      // Act
      for (const place of ['foot', 'top'] as const) {
        await scrollBarTo(document, place)
        await pressWhereItStands(page, button)
        await expect(surface).toBeVisible()
        found.push(`bar at ${place}: ${await placeOfSurface(document)}`)
        await pressWhereItStands(page, button)
        await expect(surface).toBeHidden()
      }

      // Assert
      expect(found).toEqual([
        'bar at foot: inside the window, above the bar',
        'bar at top: inside the window, below the bar',
      ])
    })
  }

  test(`the ${variant} variant arrives with its settings folded to the page under the bar, no control in their place, and the settings button in the first view of the stage at 390, 768 and 1280 px (#573)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const found: string[] = []

    // A phone's stage, a tablet's and a laptop's
    for (const width of [390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(
        `/atlas/components/hud-panel?variant=hud-panel--settings-${variant}`,
      )
      const frame = page.frameLocator('iframe.stage-frame')
      await expect(frame.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      const arrival = await frame.locator('html').evaluate((root) => {
        const view = root.ownerDocument.defaultView
        const room = root.querySelector('.cell.wide .surface.room')
        const settings = root
          .querySelector('.cell.wide .stage.rest .set')
          ?.getBoundingClientRect()
        // A page with no room or no settings button has nothing to read
        if (view === null || room === null || settings === undefined) {
          throw new Error('No room or no settings button in the Rest cell')
        }
        const controls = room.querySelectorAll(
          'a, button, input, label, select, textarea',
        ).length
        const isInFirstView =
          settings.top >= 0 && settings.bottom <= view.innerHeight
        return `${String(controls)} controls in the room, the settings button ${isInFirstView ? 'in' : 'past'} the first view`
      })
      found.push(`${String(width)}: ${arrival}`)
      await expect(frame.locator('.cell.wide .surface[popover]')).toBeHidden()
    }

    // Assert
    expect(found).toEqual([
      '390: 0 controls in the room, the settings button in the first view',
      '768: 0 controls in the room, the settings button in the first view',
      '1280: 0 controls in the room, the settings button in the first view',
    ])
  })
}

test('the settings card and menu show all of their settings with no inner scroll when the bar stands at the foot of a 768 or a 1280 px window, and their head inside a 342 or a 390 px window, where they scroll inside themselves (#573)', async ({
  page,
}) => {
  // Arrange
  const found: string[] = []

  // Both variants that float a surface of every setting above the bar
  for (const variant of ['card', 'menu'] as const) {
    // Each window the specimen must hold in
    for (const width of WINDOWS) {
      await openSpecimen(page, variant, width)
      await scrollBarTo(page.locator('html'), 'foot')
      await openSettings(page)

      // Act
      const surface = liveSurface(page)
      const measure = await surface.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return {
          rows: element.querySelectorAll('.row').length,
          isHeadInside: box.top >= -0.5,
          scrolls: element.scrollHeight > element.clientHeight,
        }
      })

      // Assert
      found.push(
        `${variant} ${String(width)}: ${String(measure.rows)} rows, head inside ${String(measure.isHeadInside)}, scrolls ${String(measure.scrolls)}`,
      )
    }
  }

  // Assert
  expect(found).toEqual([
    'card 342: 11 rows, head inside true, scrolls true',
    'card 390: 11 rows, head inside true, scrolls true',
    'card 768: 11 rows, head inside true, scrolls false',
    'card 1280: 11 rows, head inside true, scrolls false',
    'menu 342: 11 rows, head inside true, scrolls true',
    'menu 390: 11 rows, head inside true, scrolls true',
    'menu 768: 11 rows, head inside true, scrolls false',
    'menu 1280: 11 rows, head inside true, scrolls false',
  ])
})

test('the settings column shows all of its settings with no inner scroll in a 342, 390, 768 and 1280 px window, beside the transcript where the window is wide', async ({
  page,
}) => {
  // Arrange
  const found: string[] = []

  // Each window the specimen must hold in
  for (const width of WINDOWS) {
    await openSpecimen(page, 'column', width)

    // Act
    const column = restCell(page).locator('.col')
    const measure = await column.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const lines = document.querySelector('.cell.wide .lines')
      const linesBox = lines?.getBoundingClientRect()
      const rows = [...element.querySelectorAll('.row')].map((row) =>
        row.getBoundingClientRect(),
      )
      return {
        scrolls: element.scrollHeight > element.clientHeight,
        rows: rows.length,
        cut: rows.filter(
          (rect) => rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5,
        ).length,
        // The column stands beside the text where the window is 768 px wide or more, below it otherwise
        beside: linesBox ? box.left >= linesBox.right - 1 : false,
      }
    })

    // Assert
    await expect(column).toBeVisible()
    found.push(
      `${String(width)}: ${String(measure.rows)} rows, ${String(measure.cut)} cut, scrolls ${String(measure.scrolls)}, beside ${String(measure.beside)}`,
    )
  }

  // Assert
  expect(found).toEqual([
    '342: 9 rows, 0 cut, scrolls false, beside false',
    '390: 9 rows, 0 cut, scrolls false, beside false',
    '768: 9 rows, 0 cut, scrolls false, beside true',
    '1280: 9 rows, 0 cut, scrolls false, beside true',
  ])
})

test('the settings panel never breaks a word of its labels in a 342 or 390 px window, where its sections stand in a row over the chosen one, and keeps its two panes in a 768 and a 1280 px window', async ({
  page,
}) => {
  // Arrange
  const found: string[] = []
  const sections = ['Transcript', 'Bar', 'Confirm', 'General']

  // Each window the specimen must hold in
  for (const width of WINDOWS) {
    await openSpecimen(page, 'panel', width)
    await openSettings(page)
    const panel = liveSurface(page)
    const broken: string[] = []

    // Act
    for (const section of sections) {
      await panel.locator('.side', { hasText: section }).click()
      broken.push(...(await brokenWordsIn(page, '.surface[popover] .pbody')))
    }
    await panel.locator('.side', { hasText: 'Transcript' }).click()
    const label = panel.locator('.p-transcript .row span').first()
    const labelBox = await label.boundingBox()
    const places = await panel.evaluate((cell) => {
      const list = cell.querySelector('.sidebar')?.getBoundingClientRect()
      const panes = cell.querySelector('.panes')?.getBoundingClientRect()
      return {
        // The list lies over the chosen section when its bottom is above the section's top
        over: Boolean(list && panes && list.bottom <= panes.top + 1),
        // The list lies beside the section when its right edge is left of the section's left edge
        beside: Boolean(list && panes && list.right <= panes.left + 1),
      }
    })
    found.push(
      `${String(width)}: broken [${broken.join(', ')}], "Show transcript" ${String(Math.round(labelBox?.width ?? 0) >= 120)} wide enough on ${String(Math.round((labelBox?.height ?? 0) / 21))} line(s), over ${String(places.over)}, beside ${String(places.beside)}`,
    )
  }

  // Assert
  expect(found).toEqual([
    '342: broken [], "Show transcript" true wide enough on 1 line(s), over true, beside false',
    '390: broken [], "Show transcript" true wide enough on 1 line(s), over true, beside false',
    '768: broken [], "Show transcript" true wide enough on 1 line(s), over false, beside true',
    '1280: broken [], "Show transcript" true wide enough on 1 line(s), over false, beside true',
  ])
})

// One test for each variant that draws the bar in its Rest cell
for (const variant of BAR_VARIANTS) {
  test(`the ${variant} variant's Stop stops the session by mouse and by Enter, turns into Start, and Start brings the session back by Space`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, variant, 1280)
    const rest = restCell(page)
    const running = rest.getByText('Running', { exact: true })
    const stopped = rest.getByText('Stopped', { exact: true })
    await expect(running).toBeVisible()
    await expect(stopped).toBeHidden()

    // Act
    await rest.getByRole('button', { name: 'Stop', exact: true }).click()

    // Assert
    await expect(stopped).toBeVisible()
    await expect(running).toBeHidden()
    await expect(rest.getByRole('button', { name: 'Start' })).toBeVisible()

    // Act
    const start = rest.getByRole('button', { name: 'Start' })
    await start.focus()
    await page.keyboard.press('Space')

    // Assert
    await expect(running).toBeVisible()
    await expect(stopped).toBeHidden()

    // Act
    const stop = rest.getByRole('button', { name: 'Stop', exact: true })
    await stop.focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(stopped).toBeVisible()
    await expect(running).toBeHidden()
  })

  test(`the ${variant} variant's transcript button shows a transcript under the bar and hides it again, by mouse and by Enter`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, variant, 1280)
    const rest = restCell(page)
    const transcript = rest.getByRole('group', { name: 'Transcript' })
    await expect(transcript).toBeHidden()

    // Act
    await rest.getByRole('button', { name: 'Show transcript' }).click()

    // Assert
    await expect(transcript).toBeVisible()
    await expect(transcript).toContainText('Opened the report')

    // Act
    const hide = rest.getByRole('button', { name: 'Hide transcript' })
    await hide.focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(transcript).toBeHidden()
    await expect(
      rest.getByRole('button', { name: 'Show transcript' }),
    ).toBeVisible()
  })
}

test('the live Stop of the column variant stops the session in its Press cell, and its focus ring is visible when the keyboard focuses it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'column', 1280)
  const pressCell = page.locator('.cell', {
    has: page.getByRole('heading', { name: 'Press' }),
  })
  const stop = pressCell
    .getByRole('button', { name: 'Stop', exact: true })
    .first()

  // Act
  await focusByKeyboard(page, stop)
  const ring = await stop.evaluate(
    (element) => getComputedStyle(element).outlineStyle,
  )
  await page.keyboard.press('Enter')

  // Assert
  expect(ring).toBe('solid')
  await expect(pressCell.getByText('Stopped', { exact: true })).toBeVisible()
})

test.describe('on a phone with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // One test for each variant that draws the bar in its Rest cell
  for (const variant of BAR_VARIANTS) {
    test(`a tap on the ${variant} variant's Stop stops the session, and a tap on Start brings it back`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(`/specimens/hud-panel--settings-${variant}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const rest = restCell(page)

      // Act
      await rest.getByRole('button', { name: 'Stop', exact: true }).tap()

      // Assert
      await expect(rest.getByText('Stopped', { exact: true })).toBeVisible()

      // Act
      await rest.getByRole('button', { name: 'Start' }).tap()

      // Assert
      await expect(rest.getByText('Running', { exact: true })).toBeVisible()
    })

    test(`a tap on the ${variant} variant's transcript button shows the transcript`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(`/specimens/hud-panel--settings-${variant}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const rest = restCell(page)

      // Act
      await rest.getByRole('button', { name: 'Show transcript' }).tap()

      // Assert
      await expect(
        rest.getByRole('group', { name: 'Transcript' }),
      ).toBeVisible()
    })
  }
})

/** Where a page is scrolled and how tall it is. */
interface PageScroll {
  readonly y: number
  readonly height: number
}

/**
 * Reads where the page is scrolled and how tall it is.
 *
 * @param page - The page.
 * @returns The scroll position and the height of the document.
 */
async function pageScrollOf(page: Page): Promise<PageScroll> {
  return page.evaluate(() => ({
    y: window.scrollY,
    height: document.documentElement.scrollHeight,
  }))
}

/**
 * Says, in whole pixels, how far a measure moved: a move of 1 px or less reads as 0, the tolerance of a rounded box.
 *
 * @param distance - The signed distance.
 * @returns The distance rounded, or 0 within 1 px.
 */
function wholePixels(distance: number): number {
  return Math.abs(distance) <= 1 ? 0 : Math.round(distance)
}

/**
 * Describes in words what a press on the settings button did to the button and to the page.
 *
 * @param opener - Where the button stood before and stands after.
 * @param opener.before - The button's box before the press.
 * @param opener.after - The button's box after the press.
 * @param scroll - How the page's scroll and height stood before and after.
 * @param scroll.before - The page before the press.
 * @param scroll.after - The page after the press.
 * @returns One sentence with the three distances.
 */
function describePress(
  opener: { before: { y: number } | null; after: { y: number } | null },
  scroll: { before: PageScroll; after: PageScroll },
): string {
  const moved = wholePixels((opener.after?.y ?? 0) - (opener.before?.y ?? 0))
  const scrolled = wholePixels(scroll.after.y - scroll.before.y)
  const grew = scroll.after.height - scroll.before.height
  return `moved ${String(moved)} px, scrolled ${String(scrolled)} px, grew ${String(grew)} px`
}

// One test for each of the five variants
for (const variant of ['card', 'menu', 'panel', 'tray', 'column'] as const) {
  // A laptop's window and a phone's
  for (const width of [1280, 390]) {
    test(`the ${variant} variant's settings button stays under the pointer, and the page keeps its height and its scroll, when it opens and folds the settings in a ${String(width)} px window`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant, width)
      const opener = openerOf(page, variant)
      await opener.scrollIntoViewIfNeeded()
      const before = await opener.boundingBox()
      const scrollBefore = await pageScrollOf(page)
      const found: string[] = []
      // A popover variant arrives folded; the tray and the column arrive open
      const presses = POPOVER_VARIANTS.includes(variant)
        ? ['opens', 'folds']
        : ['folds', 'opens']

      // Act
      for (const press of presses) {
        await opener.click()
        // Longer than the longest transition of the surface
        await page.waitForTimeout(400)
        const description = describePress(
          { before, after: await opener.boundingBox() },
          { before: scrollBefore, after: await pageScrollOf(page) },
        )
        found.push(`${press}: ${description}`)
      }

      // Assert
      expect(found).toEqual(
        presses.map(
          (press) => `${press}: moved 0 px, scrolled 0 px, grew 0 px`,
        ),
      )
    })
  }
}

test('a tap on the column variant and the tray variant settings button leaves the button where the finger is', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  const page = await context.newPage()
  const found: string[] = []

  // The two variants whose settings button moved under the finger
  for (const variant of ['column', 'tray'] as const) {
    await page.goto(`/specimens/hud-panel--settings-${variant}`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const opener = openerOf(page, variant)
    await opener.scrollIntoViewIfNeeded()
    const before = await opener.boundingBox()

    // Act
    await opener.tap()
    await page.waitForTimeout(400)
    const after = await opener.boundingBox()
    found.push(
      `${variant}: moved ${String(Math.round((after?.y ?? 0) - (before?.y ?? 0)))} px`,
    )
  }
  await context.close()

  // Assert
  expect(found).toEqual(['column: moved 0 px', 'tray: moved 0 px'])
})

// A reader who allows motion, then one who asks for none
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the tray opens and closes in ${reducedMotion === 'reduce' ? 'one frame' : 'at least four frames of a 25 frames a second film'} with motion ${reducedMotion === 'reduce' ? 'reduced' : 'allowed'}`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion })
    await openSpecimen(page, 'tray', 1280)
    const toggle = '.cell.wide label.tg'

    // Act
    const closing = await distinctFramesOf(page, '.cell.wide .tray', toggle)
    const opening = await distinctFramesOf(page, '.cell.wide .tray', toggle)

    // Assert
    if (reducedMotion === 'reduce') {
      expect([closing, opening]).toEqual([2, 2])
    } else {
      expect(closing).toBeGreaterThanOrEqual(4)
      expect(opening).toBeGreaterThanOrEqual(4)
    }
  })
}

/** What each variant moves, as a name and the element (and pseudo-element) that carries the transition. */
const MOVING_PARTS: Record<
  Variant,
  readonly { name: string; selector: string; pseudo?: string }[]
> = {
  card: [
    { name: 'the switch track', selector: '.cell.wide .swt' },
    {
      name: 'the switch knob',
      selector: '.cell.wide .swt',
      pseudo: '::before',
    },
    { name: 'an icon button', selector: '.cell.wide .ib' },
    { name: 'the card', selector: '.cell.wide .surface[popover]' },
  ],
  menu: [
    { name: 'a check mark', selector: '.cell.wide .ck svg' },
    { name: 'a row', selector: '.cell.wide .row' },
    { name: 'the menu', selector: '.cell.wide .surface[popover]' },
  ],
  panel: [
    { name: 'the switch track', selector: '.cell.wide .swt' },
    {
      name: 'the switch knob',
      selector: '.cell.wide .swt',
      pseudo: '::before',
    },
    { name: 'a section tab', selector: '.cell.wide .side' },
    { name: 'a section', selector: '.cell.wide .pane' },
    { name: 'the panel', selector: '.cell.wide .surface[popover]' },
  ],
  tray: [
    { name: 'a tile', selector: '.cell.wide .tile' },
    { name: 'the tray', selector: '.cell.wide .tray' },
    { name: 'a button', selector: '.cell.wide .btn' },
  ],
  column: [
    { name: 'the switch track', selector: '.cell.wide .swt' },
    {
      name: 'the switch knob',
      selector: '.cell.wide .swt',
      pseudo: '::before',
    },
    { name: 'the column', selector: '.cell.wide .col' },
  ],
}

// One test for each of the five variants
for (const variant of ['card', 'menu', 'panel', 'tray', 'column'] as const) {
  test(`the ${variant} variant moves every state change over at least 100 ms when motion is allowed, and none when it is reduced`, async ({
    page,
  }) => {
    // Arrange
    const found: Record<string, number[]> = {}

    // A reader who allows motion, then one who asks for none
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      await page.emulateMedia({ reducedMotion })
      await openSpecimen(page, variant, 1280)

      // Act
      for (const part of MOVING_PARTS[variant]) {
        const ms = await transitionMs(page, part.selector, part.pseudo)
        found[part.name] = [...(found[part.name] ?? []), ms]
      }
    }

    // Assert
    for (const [name, [allowed = 0, reduced = 1]] of Object.entries(found)) {
      expect(allowed, `${name} with motion allowed`).toBeGreaterThanOrEqual(100)
      expect(reduced, `${name} with motion reduced`).toBe(0)
    }
  })

  test(`the ${variant} variant lights a hover only under (hover: hover), so that a tap leaves nothing lit`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, variant, 1280)

    // Act
    const unguarded = await page.evaluate(() => {
      const rules: string[] = []
      const walk = (list: CSSRuleList, guarded: boolean): void => {
        // Each rule of the list
        for (const rule of list) {
          // A media rule: read its rules, guarded when its condition is a hovering pointer
          if (rule instanceof CSSMediaRule) {
            walk(
              rule.cssRules,
              guarded || rule.conditionText.includes('hover: hover'),
            )
          } else if (rule instanceof CSSStyleRule) {
            // A :hover rule that no media query keeps to a hovering pointer
            if (rule.selectorText.includes(':hover') && !guarded) {
              rules.push(rule.selectorText)
            }
          }
        }
      }
      // Each style sheet of the page
      for (const sheet of document.styleSheets) {
        // A sheet of another origin can be unreadable
        try {
          walk(sheet.cssRules, false)
        } catch {
          continue
        }
      }
      return rules
    })

    // Assert
    expect(unguarded).toEqual([])
  })
}

// One test for each of the five variants
for (const variant of ['card', 'menu', 'panel', 'tray', 'column'] as const) {
  test(`the ${variant} variant has no axe violation arrived, with Stop pressed, with the transcript shown and with its settings opened or folded, in a 1280 and a 390 px window`, async ({
    page,
  }) => {
    // Arrange
    const found: string[] = []

    // A laptop's window and a phone's
    for (const width of [1280, 390]) {
      await openSpecimen(page, variant, width)
      const rest = restCell(page)

      // Act
      found.push(...(await violationsIn(page, `${String(width)} arrived`)))
      // The column has no bar in its Rest cell, so it has no Stop to press
      if (variant !== 'column') {
        await rest.getByRole('button', { name: 'Stop', exact: true }).click()
        await expect(rest.getByText('Stopped', { exact: true })).toBeVisible()
        found.push(...(await violationsIn(page, `${String(width)} stopped`)))
        await rest.getByRole('button', { name: 'Show transcript' }).click()
        await expect(
          rest.getByRole('group', { name: 'Transcript' }),
        ).toBeVisible()
        found.push(...(await violationsIn(page, `${String(width)} transcript`)))
      }
      await openerOf(page, variant).click()
      await page.waitForTimeout(400)
      // A popover variant arrives folded, so the press opens its settings; the tray and the column fold theirs
      const settings = POPOVER_VARIANTS.includes(variant) ? 'opened' : 'folded'
      found.push(...(await violationsIn(page, `${String(width)} ${settings}`)))
    }

    // Assert
    expect(found).toEqual([])
  })
}

// Round 3, slice S5: the dim sample, the focus ring, the held copies, the corners and the lit tile
for (const variant of ['card', 'menu', 'panel', 'tray', 'column'] as const) {
  test(`the ${variant} variant's Not in front bar has an opaque ground, so that the page's lines never run through its words`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, variant, 390)

    // Act
    const ground = await page
      .locator('.stage.dim .hudbar')
      .evaluate((bar) => getComputedStyle(bar).backgroundColor)

    // Assert
    expect(ground).toBe('rgb(27, 36, 51)')
  })

  test(`the ${variant} variant draws one ring round a focused slider, the row's own, and none round the slider inside it`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, variant, 1280)
    const isPopover = POPOVER_VARIANTS.includes(variant)
    // A popover variant shows its sliders once its settings are open
    if (isPopover) {
      await openSettings(page)
    }
    const slider = (isPopover ? liveSurface(page) : restCell(page))
      .locator('input[type="range"]')
      .first()

    // Act
    await focusByKeyboard(page, slider)
    const rings = await slider.evaluate((input) => {
      const row = input.closest('.row')
      return {
        input: getComputedStyle(input).outlineStyle,
        row: row === null ? 'no row' : getComputedStyle(row).outlineStyle,
      }
    })

    // Assert
    expect(rings).toEqual({ input: 'none', row: 'solid' })
  })

  test(`the ${variant} variant's held hover copy of the settings button is a picture that no key reaches`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, variant, 1280)

    // Act
    const held = page.locator('.ib.is-hover')

    // Assert
    await expect(held).toHaveJSProperty('inert', true)
  })
}

// One test for each of the five variants
for (const variant of ['card', 'menu', 'panel', 'tray', 'column'] as const) {
  test(`the ${variant} variant's corners are concentric at every window width: the stage's 26px hold the bar's 17px, which hold the buttons' 10px`, async ({
    page,
  }) => {
    // Arrange
    const found: string[] = []

    // The stage's phone window, a phone, a tablet and a laptop
    for (const width of WINDOWS) {
      await openSpecimen(page, variant, width)

      // Act
      const radii = await page
        .locator('.stage.short')
        .first()
        .evaluate((stage) => {
          const bar = stage.querySelector('.hudbar, .mirror')
          const button = stage.querySelector('.ib')
          // The first short stage always holds a bar (the column's window) with buttons
          if (bar === null || button === null) {
            return 'no bar'
          }
          return [stage, bar, button]
            .map((box) => getComputedStyle(box).borderTopLeftRadius)
            .join(' ')
        })
      found.push(`${String(width)}: ${radii}`)
    }

    // Assert
    expect(found).toEqual(
      WINDOWS.map((width) => `${String(width)}: 26px 17px 10px`),
    )
  })
}

test(
  'a lit tray tile shows a hover of its own, and a press that differs from it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openSpecimen(page, 'tray', 1280)
    const tile = restCell(page).locator('label.tile:has(input:checked)').first()
    // The look once the tile's transitions have ended, on their own timeline: each animation of the tile says when it is finished
    const look = async (): Promise<string> =>
      await tile.evaluate(async (box) => {
        // Reading a style resolves it, and so starts the transition
        void getComputedStyle(box).backgroundColor
        await Promise.all(
          box.getAnimations().map(async (animation) => animation.finished),
        )
        const style = getComputedStyle(box)
        return `${style.backgroundColor} ${style.borderTopColor}`
      })
    const box = await tile.boundingBox()
    // The tile is laid out on arrival
    if (box === null) {
      throw new Error('the lit tile has no box')
    }

    // Act
    await page.mouse.move(0, 0)
    const rest = await look()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const hovered = await look()
    await page.mouse.down()
    const pressed = await look()
    await page.mouse.up()

    // Assert
    expect({ rest, hovered, pressed }).toEqual({
      rest: 'rgb(47, 95, 168) rgb(124, 183, 255)',
      hovered: 'rgb(58, 111, 192) rgb(163, 205, 255)',
      pressed: 'rgb(36, 77, 138) rgb(163, 205, 255)',
    })
  },
)
