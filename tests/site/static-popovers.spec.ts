import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from '@playwright/test'
import type { FrameLocator, Locator, Page } from '@playwright/test'

import { builtAddresses } from './built-pages.ts'

/**
 * Holds two rules of `DESIGN.md` for the static specimens: a popup opens with the Popover API, which Escape closes with
 * the focus back on its button ("A static specimen never uses `<details>` for a popup", #559), and the popover stands
 * at the control that opened it, inside the window ("A static specimen's popover stands at the control that opened it",
 * #658). The popovers are found from the specimens' files and the build, never from a list kept by hand: every live
 * button of a static specimen page that opens a popover the browser closes on Escape (`popover="auto"`) is pressed with
 * its button at the window's top, middle and foot, in a window of 342, 390, 768 and 1280 px and in the entry page's
 * stage, and the popover it draws is measured against it. A popover placed by a bar that holds its button
 * (`position-anchor` names the bar: the HUD panel's surfaces) is measured against that bar. A dialog (`role="dialog"` or
 * `"alertdialog"`) is a view of its own over the window and not a popup of its button: it stands inside the window and
 * Escape closes it, wherever it stands.
 */

/** A static specimen page that holds a button which opens a popover, with the entry page whose stage frames it. */
interface PopoverPage {
  /** The variant's id: its page is `/specimens/<id>`. */
  readonly variant: string
  /** The address of the entry page whose stage shows the variant, without its `?variant=`. */
  readonly entryAddress: string
}

/**
 * A tag that makes a popover with its `popover` attribute bare, empty or `auto`: the kind that Escape and a press
 * outside close.
 */
const AUTO_POPOVER = /<[a-z][^<>]*\spopover(?:=(?:"auto"|""))?(?=[\s/>])/u

/** A tag of a control that opens, closes or toggles a popover. */
const POPOVER_OPENER = /<[a-z][^<>]*\spopovertarget=/u

/** The widths of window a static popover must hold in: the stage's phone window, a phone, a tablet and a laptop. */
const WIDTHS: readonly number[] = [342, 390, 768, 1280]

/** The height of every window of the test: a phone's. */
const WINDOW_HEIGHT = 844

/**
 * How far a popover may stand from its button, in px: it touches the button or stands within this much of it. The
 * popovers of #559 and #658 keep 8px; the HUD panel's surfaces stand 12px above their bar (#496), the widest gap a
 * popover of the site keeps at its control, where the faults of #658 stood 55 to 422px away.
 */
const MOST_GAP_PX = 12

/** Half a pixel of rounding, which a box's edge may stand past a line it meets. */
const ROUNDING_PX = 0.5

/** Where the reader has scrolled a button to before pressing it: near the window's top, at its middle, near its foot. */
type ButtonPlace = 'top' | 'middle' | 'foot'

/** The places of a button the test presses it at. */
const PLACES: readonly ButtonPlace[] = ['top', 'middle', 'foot']

/**
 * Finds the area of each entry of the Atlas from the content's folders: `content/atlas/<area>/<entry>.mdx`.
 *
 * @returns The area of each entry, by the entry's id.
 */
function entryAreas(): ReadonlyMap<string, string> {
  const areas = new Map<string, string>()
  // Each area's folder
  for (const area of readdirSync('content/atlas', { withFileTypes: true })) {
    // A file at the Atlas's root is no area
    if (!area.isDirectory()) {
      continue
    }
    // Each entry of the area
    for (const file of readdirSync(join('content/atlas', area.name))) {
      areas.set(file.replace(/\.mdx$/u, ''), area.name)
    }
  }
  return areas
}

/**
 * Reads one variant file for the three keys that find its static specimen: its id, its entry and its specimen's file.
 *
 * @param file - The variant file's path, under `variants/`.
 * @returns The three keys, or `null` when a key is missing or the specimen is no static one (`.html`).
 */
function staticVariantOf(file: string): {
  readonly id: string
  readonly entry: string
  readonly specimen: string
} | null {
  const { id, entry, specimen }: Record<string, unknown> = JSON.parse(
    readFileSync(file, 'utf8'),
  )
  // Only a variant whose three keys are words, and whose specimen is markup, has a static specimen
  return typeof id === 'string' &&
    typeof entry === 'string' &&
    typeof specimen === 'string' &&
    specimen.endsWith('.html')
    ? { id, entry, specimen }
    : null
}

/**
 * Reads one variant file and says whether its specimen is a static one whose markup holds a button that opens a
 * popover which Escape closes.
 *
 * @param file - The variant file's path, under `variants/`.
 * @param built - The addresses of the build's pages.
 * @param areas - The area of each entry.
 * @returns The page, or `null` when the variant is no such static specimen in the build.
 */
function popoverPageOf(
  file: string,
  built: ReadonlySet<string>,
  areas: ReadonlyMap<string, string>,
): PopoverPage | null {
  const variant = staticVariantOf(file)
  // A variant with no static specimen, or whose page the build has not written, holds no static popover
  if (variant === null || !built.has(`/specimens/${variant.id}`)) {
    return null
  }
  const { id, entry, specimen } = variant
  const markup = readFileSync(join('specimens', specimen), 'utf8')
  const entryAddress = `/atlas/${areas.get(entry) ?? ''}/${entry}`
  // Only a specimen that holds both a popover that Escape closes and a control that opens one is measured
  return AUTO_POPOVER.test(markup) &&
    POPOVER_OPENER.test(markup) &&
    built.has(entryAddress)
    ? { variant: id, entryAddress }
    : null
}

/**
 * Lists every static specimen page of the build whose markup holds a button that opens a popover which Escape closes.
 *
 * @returns The pages, in the order of their variants' ids.
 */
function staticPopoverPages(): PopoverPage[] {
  const built = new Set(builtAddresses('.html'))
  const areas = entryAreas()
  return readdirSync('variants', { withFileTypes: true })
    .filter((folder) => folder.isDirectory())
    .flatMap((folder) =>
      readdirSync(join('variants', folder.name))
        .filter((file) => file.endsWith('.json'))
        .map((file) =>
          popoverPageOf(join('variants', folder.name, file), built, areas),
        ),
    )
    .filter((page): page is PopoverPage => page !== null)
    .toSorted((first, second) => first.variant.localeCompare(second.variant))
}

/** A live button of a page that opens a popover, as the page lists it. */
interface Opener {
  /** Its place among the page's elements with a `popovertarget`. */
  readonly index: number
  /** Its name, as a reader hears it. */
  readonly name: string
  /** The id of the popover it opens. */
  readonly target: string
}

/**
 * Lists the live buttons of a document that open a popover which Escape closes: a button with a `popovertarget` that
 * shows or toggles an `auto` popover, drawn, and in no `inert` or `aria-hidden` part (a picture of a state). A button
 * inside its own popover (a Done) is no opener.
 *
 * Runs inside the page, so it closes over nothing outside itself.
 *
 * @returns The openers, in the order of the document.
 */
function openersInDocument(): Opener[] {
  /** The popover a button opens and Escape closes, or `null` where it only hides one, holds it, or opens none. */
  const autoPopoverOf = (opener: Element): HTMLElement | null => {
    const target = document.getElementById(
      opener.getAttribute('popovertarget') ?? '',
    )
    const shows = opener.getAttribute('popovertargetaction') !== 'hide'
    // A button that only hides, that stands in its own popover, or whose popover Escape does not close opens nothing
    return target?.popover === 'auto' && shows && !target.contains(opener)
      ? target
      : null
  }
  /** Whether a reader can press the button: it is drawn at this width, and in no picture of a state. */
  const isLive = (opener: Element): boolean =>
    opener.closest('[inert], [aria-hidden="true"]') === null &&
    opener.checkVisibility({ visibilityProperty: true })
  /** The button's name, as a reader hears it. */
  const nameOf = (opener: Element): string =>
    (opener.getAttribute('aria-label') ?? opener.textContent)
      .replaceAll(/\s+/gu, ' ')
      .trim()
  return [...document.querySelectorAll('[popovertarget]')].flatMap(
    (opener, index) => {
      const target = autoPopoverOf(opener)
      // A button that opens nothing to measure, or that no reader can press, is left out
      return target === null || !isLive(opener)
        ? []
        : [{ index, name: nameOf(opener), target: target.id }]
    },
  )
}

/**
 * Scrolls a document so that a button stands at a place of its window, as a reader scrolls to it before a press: its top
 * 80 px under the window's top, its middle at the window's middle, or its foot 80 px above the window's foot (out of the
 * 64 px band that the specimens' `scroll-padding` keeps). A page too short to scroll so far stops at its end.
 *
 * @param opener - The button.
 * @param place - Where it is to stand.
 */
async function scrollButtonTo(
  opener: Locator,
  place: ButtonPlace,
): Promise<void> {
  await opener.evaluate((element, where) => {
    const box = element.getBoundingClientRect()
    const offsets: Record<ButtonPlace, number> = {
      top: box.top - 80,
      middle: box.top + box.height / 2 - window.innerHeight / 2,
      foot: box.bottom - window.innerHeight + 80,
    }
    window.scrollBy({ top: offsets[where], behavior: 'instant' })
  }, place)
}

/** A box of the page, in its window's coordinates. */
interface Box {
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
}

/** A popover read in its own document: where it stands now, the box it must stand at, and its window. */
interface PopoverInDocument {
  /** The popover's box now. */
  readonly open: Box
  /** The box it must stand at: its button, or the bar that holds the button when the popover is placed by that bar. */
  readonly at: Box
  /** What that box is: `its button`, or the bar's tag and class. */
  readonly atName: string
  /** Whether the popover is a dialog, a view of its own over the window. */
  readonly isDialog: boolean
  readonly windowWidth: number
  readonly windowHeight: number
  /** Where asked: the button pressed twice, and the popover's box at each moment of the open and the close that follow. */
  readonly film: {
    readonly rest: Box
    readonly opening: readonly Box[]
    readonly closing: readonly Box[]
  } | null
}

/**
 * Reads a popover in its own document. The box it must stand at is its button, or the element that holds the button and
 * that the popover is placed by (its `position-anchor` names that element's `anchor-name`: the floating navbar's sheet
 * hangs from the bar that holds Menu). Where moments are asked for, it also presses the button to open the popover and
 * again to close it: each press shows or hides it in the same task, and the transitions that start are paused at once,
 * set to each moment (a share of each transition's own length), read, then finished.
 *
 * Runs inside the page, so it closes over nothing outside itself.
 *
 * @param button - The button that opens the popover.
 * @param input - The popover's id, and the moments of its open and close to read (none to read where it stands now).
 * @returns The popover as its document draws it.
 * @throws When the document holds no element of that id.
 */
function readInDocument(
  button: Element,
  input: { readonly targetId: string; readonly moments: readonly number[] },
): PopoverInDocument {
  const popover = button.ownerDocument.getElementById(input.targetId)
  // A button whose popover is gone opened nothing to read
  if (popover === null) {
    throw new Error(`No popover #${input.targetId}`)
  }
  const anchorName = getComputedStyle(popover)
    .getPropertyValue('position-anchor')
    .trim()
  let at: Element = button
  // The button and each element that holds it, nearest first: the first whose anchor name places the popover
  for (
    let holder: Element | null = button;
    holder !== null && anchorName.startsWith('--');
    holder = holder.parentElement
  ) {
    const names = getComputedStyle(holder)
      .getPropertyValue('anchor-name')
      .split(',')
      .map((name) => name.trim())
    // The holder that the popover is placed by is the box it must stand at
    if (names.includes(anchorName)) {
      at = holder
      break
    }
  }
  const boxOf = (element: Element): Box => {
    const { top, right, bottom, left } = element.getBoundingClientRect()
    return { top, right, bottom, left }
  }
  const filmOfTransitions = (): Box[] => {
    const transitions = popover
      .getAnimations()
      .filter((animation) => animation instanceof CSSTransition)
    // Each transition stands still from the moment it starts
    for (const transition of transitions) {
      transition.pause()
    }
    const boxes = input.moments.map((moment) => {
      // Each transition is set to the same share of its own length
      for (const transition of transitions) {
        const end = Number(transition.effect?.getComputedTiming().endTime ?? 0)
        transition.currentTime = end * moment
      }
      return boxOf(popover)
    })
    // The page goes on as it would have
    for (const transition of transitions) {
      transition.finish()
    }
    return boxes
  }
  let film: PopoverInDocument['film'] = null
  // Only a reader that asks for moments presses the button
  if (input.moments.length > 0 && button instanceof HTMLElement) {
    button.click()
    const opening = filmOfTransitions()
    const rest = boxOf(popover)
    button.click()
    film = { rest, opening, closing: filmOfTransitions() }
  }
  return {
    open: boxOf(popover),
    at: boxOf(at),
    atName:
      at === button
        ? 'its button'
        : `the ${at.tagName.toLowerCase()}.${[...at.classList].join('.')} that holds its button`,
    isDialog: ['dialog', 'alertdialog'].includes(
      popover.getAttribute('role') ?? '',
    ),
    windowWidth: window.innerWidth,
    windowHeight: window.innerHeight,
    film,
  }
}

/**
 * Says where an open popover stands against the button that opened it and against its window, in its own document's
 * coordinates, as the faults a reader would see: a popover that lies over its button, stands further than
 * {@link MOST_GAP_PX} from it, or reaches past an edge of the window. A dialog is only held inside the window.
 *
 * @param opener - The button.
 * @param targetId - The id of the popover, open.
 * @returns One line for each fault, empty when the popover stands at its button inside the window.
 */
async function faultsOfPlace(
  opener: Locator,
  targetId: string,
): Promise<string[]> {
  const { open, at, atName, isDialog, windowWidth, windowHeight } =
    await opener.evaluate(readInDocument, { targetId, moments: [] })
  const across = Math.max(0, open.left - at.right, at.left - open.right)
  const down = Math.max(0, open.top - at.bottom, at.top - open.bottom)
  const gap = Math.hypot(across, down)
  const overlapAcross =
    Math.min(open.right, at.right) - Math.max(open.left, at.left)
  const overlapDown =
    Math.min(open.bottom, at.bottom) - Math.max(open.top, at.top)
  const faults: string[] = []
  // A popup that covers part of its button hides what opened it
  if (!isDialog && overlapAcross > 1 && overlapDown > 1) {
    faults.push(
      `lies over ${atName} (${String(Math.round(overlapAcross))} by ${String(Math.round(overlapDown))} px)`,
    )
  }
  // A popup that stands away from its button reads as no part of it
  if (!isDialog && gap > MOST_GAP_PX + ROUNDING_PX) {
    faults.push(`stands ${String(Math.round(gap))} px from ${atName}`)
  }
  return [...faults, ...faultsOfWindow(open, windowWidth, windowHeight)]
}

/**
 * Says whether a box reaches past an edge of its window, give or take half a pixel of rounding.
 *
 * @param open - The box.
 * @param windowWidth - The window's width.
 * @param windowHeight - The window's height.
 * @returns One line when it does, none when it lies inside the window.
 */
function faultsOfWindow(
  open: Box,
  windowWidth: number,
  windowHeight: number,
): string[] {
  const isInside =
    open.top >= -ROUNDING_PX &&
    open.left >= -ROUNDING_PX &&
    open.bottom <= windowHeight + ROUNDING_PX &&
    open.right <= windowWidth + ROUNDING_PX
  // A popover that reaches past an edge of the window cannot be read whole
  return isInside
    ? []
    : [
        `reaches past the window (${String(Math.round(open.left))},${String(Math.round(open.top))} to ${String(Math.round(open.right))},${String(Math.round(open.bottom))} in ${String(windowWidth)} by ${String(windowHeight)})`,
      ]
}

/**
 * Waits until every animation and transition of a popover and what it holds has ended, so that its box is the one it
 * rests in.
 *
 * @param popover - The popover.
 */
async function settled(popover: Locator): Promise<void> {
  await popover.evaluate(async (element) => {
    await Promise.all(
      element
        .getAnimations({ subtree: true })
        .map(async (animation) => animation.finished.catch(() => undefined)),
    )
  })
}

/**
 * Says whether a popover stands open.
 *
 * @param popover - The popover.
 * @returns Whether the browser shows it as open.
 */
async function isOpen(popover: Locator): Promise<boolean> {
  return popover.evaluate((element) => element.matches(':popover-open'))
}

/**
 * Presses Escape on an open popover and, when it closed, waits until the page has answered the close. The browser fires
 * the popover's `toggle` event in a task of its own after the key, and the specimen's document answers the close there:
 * it gives the focus back to the button and brings a keyboard's focus into the window ({@link returnFocusFromPopovers}
 * of `specimens/popover-focus.ts`, a listener on the document, which the event meets before it reaches the popover). A
 * step taken before that answer is undone by it: on a loaded runner Chromium fired the event only after the test had
 * scrolled the next button to the window's top, and the answer scrolled the closed popover's button, which still held
 * the focus, back into the window near the page's top, so that the next popover was read under a bar far below the
 * window (#802).
 *
 * @param page - The page, which the key is pressed on.
 * @param popover - The popover, open.
 * @returns Whether Escape closed it.
 */
async function closeWithEscape(page: Page, popover: Locator): Promise<boolean> {
  // The listener stands before the key, so that an event fired at once is not missed
  const closed = await popover.evaluateHandle((element) => ({
    answered: new Promise<void>((resolve) => {
      const answer = (event: Event): void => {
        // Only the event of the close ends the wait
        if ('newState' in event && event.newState === 'closed') {
          element.removeEventListener('toggle', answer)
          resolve()
        }
      }
      element.addEventListener('toggle', answer)
    }),
  }))
  await page.keyboard.press('Escape')
  const didClose = !(await isOpen(popover))
  // A popover that Escape left open fires no close to wait for
  if (didClose) {
    await closed.evaluate(async ({ answered }) => answered)
  }
  await closed.dispose()
  return didClose
}

/**
 * Says whether the focus of its document is on an element.
 *
 * @param element - The element.
 * @returns Whether it is its document's focused element.
 */
async function isFocused(element: Locator): Promise<boolean> {
  return element.evaluate((node) => node.ownerDocument.activeElement === node)
}

/**
 * Focuses an element without scrolling, as the keyboard's Tab would have left it where the reader scrolled.
 *
 * @param element - The element.
 */
async function focusInPlace(element: Locator): Promise<void> {
  await element.evaluate((node) => {
    // Only an element that can take the focus is focused
    if (node instanceof HTMLElement || node instanceof SVGElement) {
      node.focus({ preventScroll: true })
    }
  })
}

/**
 * Presses Escape and says what it left: the popover open, or the focus off the button that opened it.
 *
 * @param page - The page, which the key is pressed on.
 * @param button - The button that opened the popover.
 * @param popover - The popover, open.
 * @param from - Where the focus stood as Escape was pressed, for the line.
 * @returns One line for a fault, none when Escape closed the popover with the focus on its button.
 */
async function faultsOfEscape(
  page: Page,
  button: Locator,
  popover: Locator,
  from: string,
): Promise<string[]> {
  // Escape closes the popover and leaves the focus on the button, or gives it back to it
  if (!(await closeWithEscape(page, popover))) {
    return [`Escape ${from} leaves it open`]
  }
  return (await isFocused(button))
    ? []
    : [`Escape ${from} leaves the focus off its button`]
}

/**
 * Opens a popover again by Enter on its button, puts the focus on its first control, presses Escape and says what it
 * left. A popover with no control inside is only closed again.
 *
 * @param page - The page, which the keys are pressed on.
 * @param button - The button that opens the popover.
 * @param popover - The popover, closed.
 * @returns One line for a fault, none when Escape closed the popover with the focus back on its button.
 */
async function faultsOfEscapeFromInside(
  page: Page,
  button: Locator,
  popover: Locator,
): Promise<string[]> {
  const inside = popover
    .locator(
      'a[href], button:not([disabled]), input:not([disabled]), select, textarea',
    )
    .first()
  await focusInPlace(button)
  await page.keyboard.press('Enter')
  await expect.poll(async () => isOpen(popover)).toBe(true)
  // A popover with no control inside has nothing to focus: it is closed again from its button
  if ((await inside.count()) === 0) {
    await closeWithEscape(page, popover)
    return []
  }
  await focusInPlace(inside)
  return faultsOfEscape(page, button, popover, 'inside it')
}

/** What pressing one button at one place found. */
interface PressFindings {
  /** Whether the popover drew a box: a popover that holds a state draws none and is no popup to measure. */
  readonly drew: boolean
  /** One line for each fault, empty when the popover stood at its button and Escape closed it. */
  readonly faults: string[]
}

/**
 * Opens a popover with its button by Enter, reads where it stands, and closes it with Escape, from its button and, where
 * asked, from the first control inside it.
 *
 * @param page - The page, which the keys are pressed on.
 * @param root - The specimen's document: the page's, or the stage frame's.
 * @param opener - What the document lists of the button.
 * @param place - Where the button stands in its window.
 * @param fromInside - Whether to close it a second time from the first control inside it.
 * @returns What the presses found.
 */
async function pressAndMeasure(
  page: Page,
  root: Page | FrameLocator,
  opener: Opener,
  place: ButtonPlace,
  fromInside: boolean,
): Promise<PressFindings> {
  const button = root.locator('[popovertarget]').nth(opener.index)
  const popover = root.locator(`[id="${opener.target}"]`)
  const faults: string[] = []
  await scrollButtonTo(button, place)
  await focusInPlace(button)
  await page.keyboard.press('Enter')
  await expect.poll(async () => isOpen(popover)).toBe(true)
  await settled(popover)
  const drew = await popover.evaluate((element) => element.checkVisibility())
  // A popover that holds a state draws nothing to measure: it is closed again and left out
  if (drew) {
    faults.push(...(await faultsOfPlace(button, opener.target)))
  }
  faults.push(...(await faultsOfEscape(page, button, popover, 'on its button')))
  // From inside: open it again, focus its first control, and Escape gives the focus back to the button
  if (fromInside && drew && !(await isOpen(popover))) {
    faults.push(...(await faultsOfEscapeFromInside(page, button, popover)))
  }
  return {
    drew,
    faults: faults.map(
      (fault) => `${place}, "${opener.name}" (#${opener.target}): ${fault}`,
    ),
  }
}

const POPOVER_PAGES = staticPopoverPages()

test('the static specimen pages with a popover are found from the specimens and the build, the seven popups of #559, the navigation bar and the four popovers of #658 among them', () => {
  // Arrange
  const variants = POPOVER_PAGES.map(({ variant }) => variant)

  // Act
  const found = [
    'breadcrumbs--states',
    'chat-launcher--labelled-tile-launcher',
    'floating-action-button--states',
    'floating-navbar--pill-over-page',
    'hero--platform-download',
    'landing-page--phone',
    'path-bar--finder-window',
    'navigation-bar--states',
    'popover--states',
    'multi-select--states',
    'keyboard-accessibility--states',
    'sidebar-layout--states',
  ].filter((variant) => variants.includes(variant))

  // Assert
  // A scan that found nothing, or missed one of the popovers the two issues name, would pass on nothing
  expect(found).toEqual([
    'breadcrumbs--states',
    'chat-launcher--labelled-tile-launcher',
    'floating-action-button--states',
    'floating-navbar--pill-over-page',
    'hero--platform-download',
    'landing-page--phone',
    'path-bar--finder-window',
    'navigation-bar--states',
    'popover--states',
    'multi-select--states',
    'keyboard-accessibility--states',
    'sidebar-layout--states',
  ])
})

// One test for each width: the popover specimen's own live bubble and the picture of it beside it
for (const width of WIDTHS) {
  test(`at ${String(width)} px the popover specimen's live bubble opens in the Closed cell, over the place that says it opens there, and never over the Open cell's picture of it (#658)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: WINDOW_HEIGHT })
    await page.goto('/specimens/popover--states')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const trigger = page.locator('.pop > [popovertarget="pop-closed"]')
    const bubble = page.locator('#pop-closed')
    await scrollButtonTo(trigger, 'middle')

    // Act
    await focusInPlace(trigger)
    await page.keyboard.press('Enter')
    await expect.poll(async () => isOpen(bubble)).toBe(true)
    await settled(bubble)
    const sharedWith = await bubble.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const [closed, open] = [
        ...element.ownerDocument.querySelectorAll('.cell'),
      ].map((cell) => cell.getBoundingClientRect())
      const overlap = (cell: DOMRect | undefined): number =>
        cell === undefined
          ? -1
          : Math.max(
              0,
              Math.min(box.right, cell.right) - Math.max(box.left, cell.left),
            ) *
            Math.max(
              0,
              Math.min(box.bottom, cell.bottom) - Math.max(box.top, cell.top),
            )
      return {
        closedCell: Math.round(overlap(closed)),
        openCell: Math.round(overlap(open)),
        area: Math.round(box.width * box.height),
      }
    })

    // Assert
    await expect(page.locator('.gh')).toBeHidden()
    expect(sharedWith.openCell).toBe(0)
    expect(sharedWith.closedCell).toBe(sharedWith.area)
  })
}

// One test for each page and width
for (const { variant } of POPOVER_PAGES) {
  // Each width of window a popover must hold in
  for (const width of WIDTHS) {
    test(`on its own page at ${String(width)} px, every popover of ${variant} opens at its button and inside the window with its button at the window's top, middle and foot, and Escape closes it with the focus on its button (#559, #658)`, async ({
      page,
    }) => {
      // Arrange
      // The place is read at rest: an opening popover rises the last pixels into it
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: WINDOW_HEIGHT })
      await page.goto(`/specimens/${variant}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const openers = await page.evaluate(openersInDocument)
      const faults: string[] = []

      // Act
      for (const opener of openers) {
        // Each place of the button in the window
        for (const place of PLACES) {
          const pressed = await pressAndMeasure(
            page,
            page,
            opener,
            place,
            place === 'middle',
          )
          faults.push(...pressed.faults)
        }
      }

      // Assert
      expect(faults).toEqual([])
    })
  }
}

// One test for each page and width of the stage: a phone's, whose stage lays the specimen out at 342 px, and a laptop's
for (const { variant, entryAddress } of POPOVER_PAGES) {
  // A phone's window and a laptop's
  for (const width of [390, 1280]) {
    test(`in the entry page's stage at ${String(width)} px, every popover of ${variant} opens at its button and inside the stage's window, and Escape closes it with the focus on its button and the reader still in the specimen (#559, #658)`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: WINDOW_HEIGHT })
      await page.goto(`${entryAddress}?variant=${variant}`)
      const stage = page.locator('iframe.stage-frame')
      const frame = page.frameLocator('iframe.stage-frame')
      await expect(frame.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const operate = page.getByRole('button', {
        name: 'Operate the specimen',
      })
      await focusInPlace(operate)
      await page.keyboard.press('Enter')
      await expect(stage).not.toHaveAttribute('inert', '')
      const openers = await frame.locator('html').evaluate(openersInDocument)
      const faults: string[] = []

      // Act
      for (const opener of openers) {
        const pressed = await pressAndMeasure(
          page,
          frame,
          opener,
          'middle',
          true,
        )
        faults.push(...pressed.faults)
        // Escape that closed a popover keeps the reader in the specimen
        if ((await stage.getAttribute('inert')) !== null) {
          faults.push(`"${opener.name}": Escape left the specimen`)
        }
      }

      // Assert
      expect(faults).toEqual([])
    })
  }
}

/** The moments of an open or a close at which a popover's box is read, as shares of each of its transitions. */
const MOTION_MOMENTS = [0, 0.25, 0.5, 0.75, 1] as const

/**
 * Turns a box upside down about the window's top edge, so that a popover above its button reads as one below it.
 *
 * @param box - The box.
 * @returns The box turned.
 */
function upsideDown(box: Box): Box {
  return {
    top: -box.bottom,
    bottom: -box.top,
    left: box.left,
    right: box.right,
  }
}

/**
 * Says how a popover's box at one moment stands against the box it rests in and its button, the popover read as one
 * under its button: it reaches past its far edge or its sides, stands further from the button than it rests, or lies
 * over the button.
 *
 * @param box - Its box at the moment.
 * @param rest - The box it rests in.
 * @param button - Its button's box.
 * @param isUnderButton - Whether it rests under its button (or above it, read upside down), and not beside it.
 * @returns One line for each fault, none when it breaks nothing.
 */
function faultsOfMoment(
  box: Box,
  rest: Box,
  button: Box,
  isUnderButton: boolean,
): string[] {
  const faults: readonly (readonly [boolean, string])[] = [
    [
      isUnderButton && box.bottom > rest.bottom + 1,
      'reaches past its far edge',
    ],
    [
      isUnderButton && box.top > rest.top + 1,
      'stands further from its button than it rests',
    ],
    [isUnderButton && box.top < button.bottom - 1, 'lies over its button'],
    [
      box.left < rest.left - 1 || box.right > rest.right + 1,
      'reaches past its sides',
    ],
  ]
  return faults.filter(([isBroken]) => isBroken).map(([, line]) => line)
}

/**
 * Says how a popover's box moves at the moments of its open and its close against the box it rests in and its button:
 * it comes from its button and goes back to it when it stays on its own side of the button, stands no further from the
 * button than it rests, and never reaches past the far edges of the box it rests in. A moment at which it has closed
 * draws no box and is left out.
 *
 * @param button - The box the popover must stand at: its button, or the box that holds the button and places it.
 * @param film - The popover's box at the moments of its open and its close, and the box it rests in.
 * @returns One line for each moment that breaks it, empty when none does.
 */
function faultsOfMotion(
  button: Box,
  film: NonNullable<PopoverInDocument['film']>,
): string[] {
  const isAbove = film.rest.bottom <= button.top + ROUNDING_PX
  const isBelow = film.rest.top >= button.bottom - ROUNDING_PX
  // A popover above its button is read upside down, as one under it
  const turned = (box: Box): Box => (isAbove ? upsideDown(box) : box)
  const moments = [
    ...film.opening.map((box, index) => ({
      box,
      moment: `open ${String(MOTION_MOMENTS[index])}`,
    })),
    ...film.closing.map((box, index) => ({
      box,
      moment: `close ${String(MOTION_MOMENTS[index])}`,
    })),
  ].filter(({ box }) => box.right - box.left >= 1 && box.bottom - box.top >= 1)
  return moments.flatMap(({ box, moment }) =>
    faultsOfMoment(
      turned(box),
      turned(film.rest),
      turned(button),
      isAbove || isBelow,
    ).map(
      (fault) =>
        `${moment}: ${fault} (${String(Math.round(box.left))},${String(Math.round(box.top))} to ${String(Math.round(box.right))},${String(Math.round(box.bottom))}, at rest ${String(Math.round(film.rest.left))},${String(Math.round(film.rest.top))} to ${String(Math.round(film.rest.right))},${String(Math.round(film.rest.bottom))})`,
    ),
  )
}

// One test for each page and width: the motion of every popover, with its button at the window's middle
for (const { variant } of POPOVER_PAGES) {
  // A phone's window and a laptop's
  for (const width of [390, 1280]) {
    test(`at ${String(width)} px every popover of ${variant} opens from its button and closes back to it as one box: at each moment it stands on its own side of the button, no further from it than it rests, and inside its own far edges (#559)`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.setViewportSize({ width, height: WINDOW_HEIGHT })
      await page.goto(`/specimens/${variant}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const openers = await page.evaluate(openersInDocument)
      const faults: string[] = []

      // Act
      for (const opener of openers) {
        const button = page.locator('[popovertarget]').nth(opener.index)
        await scrollButtonTo(button, 'middle')
        const { at, film } = await button.evaluate(readInDocument, {
          targetId: opener.target,
          moments: MOTION_MOMENTS,
        })
        // A popover that draws no box has no motion to read
        if (film !== null && film.rest.right > film.rest.left) {
          faults.push(
            ...faultsOfMotion(at, film).map(
              (fault) => `"${opener.name}" (#${opener.target}): ${fault}`,
            ),
          )
        }
      }

      // Assert
      expect(faults).toEqual([])
    })
  }
}

test("the hero's phone Menu sheet is solid, so that the headline under it never reads through its links (#559, pr602-mi-102)", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: WINDOW_HEIGHT })
  await page.goto('/specimens/hero--platform-download')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const sheet = page.locator('#hp-sheet')

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()

  // Assert
  await expect(sheet).toBeVisible()
  await expect(sheet).toHaveCSS('background-color', 'rgb(24, 24, 28)')
  await expect(sheet).toHaveCSS('opacity', '1')
})
