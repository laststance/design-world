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

/** How far a popover may stand from its button, in px: it touches the button or stands within this much of it. */
const MOST_GAP_PX = 8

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
  const variant: { id?: unknown; entry?: unknown; specimen?: unknown } =
    JSON.parse(readFileSync(file, 'utf8'))
  const { id, entry, specimen } = variant
  // A variant with no static specimen, or whose page the build has not written, holds no static popover
  if (
    typeof id !== 'string' ||
    typeof entry !== 'string' ||
    typeof specimen !== 'string' ||
    !specimen.endsWith('.html') ||
    !built.has(`/specimens/${id}`)
  ) {
    return null
  }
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
  return [...document.querySelectorAll('[popovertarget]')].flatMap(
    (opener, index) => {
      const target = document.getElementById(
        opener.getAttribute('popovertarget') ?? '',
      )
      const action = opener.getAttribute('popovertargetaction') ?? 'toggle'
      const isLive =
        opener.closest('[inert], [aria-hidden="true"]') === null &&
        opener.checkVisibility({ visibilityProperty: true })
      // A button that only hides, that stands in its own popover, that is a picture or is not drawn at this width, or
      // whose popover Escape does not close, opens nothing to measure
      if (
        target === null ||
        target.popover !== 'auto' ||
        action === 'hide' ||
        target.contains(opener) ||
        !isLive
      ) {
        return []
      }
      const name = (
        opener.getAttribute('aria-label') ??
        opener.textContent ??
        ''
      )
        .replaceAll(/\s+/gu, ' ')
        .trim()
      return [{ index, name, target: target.id }]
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

/** Where an open popover stands, read in its own document: its box, the box it belongs to, and its window. */
interface PlaceOfPopover {
  /** The popover's box. */
  readonly open: Box
  /** The box it must stand at: its button, or the bar that holds the button when the popover is placed by that bar. */
  readonly at: Box
  /** What that box is: `its button`, or the bar's tag and class. */
  readonly atName: string
  /** Whether the popover is a dialog, a view of its own over the window. */
  readonly isDialog: boolean
  readonly windowWidth: number
  readonly windowHeight: number
}

/**
 * Reads where an open popover stands, in its own document. The box it must stand at is its button, or the element that
 * holds the button and that the popover is placed by (its `position-anchor` names that element's `anchor-name`: the HUD
 * panel's surfaces stand on the bar that holds Settings).
 *
 * Runs inside the page, so it closes over nothing outside itself.
 *
 * @param button - The button that opened the popover.
 * @param targetId - The popover's id.
 * @returns Its place.
 * @throws When the document holds no element of that id.
 */
function placeInDocument(button: Element, targetId: string): PlaceOfPopover {
  const popover = button.ownerDocument.getElementById(targetId)
  // A button whose popover is gone opened nothing to read
  if (popover === null) {
    throw new Error(`No popover #${targetId}`)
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
    await opener.evaluate(placeInDocument, targetId)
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
  if (!isDialog && gap > MOST_GAP_PX) {
    faults.push(`stands ${String(Math.round(gap))} px from ${atName}`)
  }
  // A popover that reaches past an edge of the window cannot be read whole
  if (
    open.top < -ROUNDING_PX ||
    open.left < -ROUNDING_PX ||
    open.bottom > windowHeight + ROUNDING_PX ||
    open.right > windowWidth + ROUNDING_PX
  ) {
    faults.push(
      `reaches past the window (${String(Math.round(open.left))},${String(Math.round(open.top))} to ${String(Math.round(open.right))},${String(Math.round(open.bottom))} in ${String(windowWidth)} by ${String(windowHeight)})`,
    )
  }
  return faults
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
  await page.keyboard.press('Escape')
  // Escape from the button closes the popover and leaves the focus on the button
  if (await isOpen(popover)) {
    faults.push('Escape on its button leaves it open')
  } else if (!(await isFocused(button))) {
    faults.push('Escape on its button leaves the focus elsewhere')
  }
  const inside = popover
    .locator(
      'a[href], button:not([disabled]), input:not([disabled]), select, textarea',
    )
    .first()
  // From inside: open it again, focus its first control, and Escape gives the focus back to the button
  if (fromInside && drew && !(await isOpen(popover))) {
    await focusInPlace(button)
    await page.keyboard.press('Enter')
    await expect.poll(async () => isOpen(popover)).toBe(true)
    // A popover with no control inside has nothing to focus
    if ((await inside.count()) > 0) {
      await focusInPlace(inside)
      await page.keyboard.press('Escape')
      // Escape from inside closes it and hands the focus back to its button
      if (await isOpen(popover)) {
        faults.push('Escape inside it leaves it open')
      } else if (!(await isFocused(button))) {
        faults.push('Escape inside it leaves the focus off its button')
      }
    } else {
      await page.keyboard.press('Escape')
    }
  }
  return {
    drew,
    faults: faults.map(
      (fault) => `${place}, "${opener.name}" (#${opener.target}): ${fault}`,
    ),
  }
}

const POPOVER_PAGES = staticPopoverPages()

test('the static specimen pages with a popover are found from the specimens and the build', () => {
  // Arrange
  const variants = POPOVER_PAGES.map(({ variant }) => variant)

  // Act
  const found = [
    'popover--states',
    'multi-select--states',
    'keyboard-accessibility--states',
    'sidebar-layout--states',
  ].filter((variant) => variants.includes(variant))

  // Assert
  // A scan that found nothing, or missed the four popovers of #658, would pass on nothing
  expect(found).toEqual([
    'popover--states',
    'multi-select--states',
    'keyboard-accessibility--states',
    'sidebar-layout--states',
  ])
})

// One test for each page and width
for (const { variant } of POPOVER_PAGES) {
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
