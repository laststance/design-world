import { expect, test } from '@playwright/test'
import type { JSHandle, Page } from '@playwright/test'

import { HELD_STATE_SELECTOR } from '../../lib/held-states.ts'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { AUTHORED_TAB_ORDER, pressTab } from './tab-key.ts'

/**
 * Every specimen page is a document of its own, outside the site's frame, so the site's rule of the focus mark
 * (`site-rules.spec.ts`) leaves it out. A reader who works the keyboard goes through a specimen as well: this file
 * Tabs through each specimen page and holds every stop to what that reader needs.
 */

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** The windows a reader opens a specimen in: a laptop's, and a phone's, where the stage wraps to one column. */
const WINDOWS = [
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'phone', width: 390, height: 844 },
] as const

/** The most Tab stops a specimen has. The largest one has 28; a page that goes past this holds the focus in a loop. */
const MOST_STOPS = 80

/** The time a test that opens a part of the specimens allows for each page: its load, its Tab stops and their pictures. */
const MS_PER_PAGE = 30_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** A box may reach this far past the viewport before it counts as outside it: the browser rounds a box to the pixel. */
const ROUNDING_PX = 1

/** What the page says of a Tab stop's name and kind. */
interface StopIdentity {
  /** The control's tag. */
  readonly tag: string
  /** The control's id, empty when it has none. */
  readonly id: string
  /** The control's `class` attribute, `null` when it has none. */
  readonly className: string | null
  /** The words that name the control: its `aria-label`, else its label's text, else its own text. */
  readonly words: string
  /**
   * Whether the stop is a copy of a state that the specimen holds on by a class (`is-hover`, `is-focus`, `is-active`,
   * `is-pressed`, `is-press`, `is-drag`: {@link HELD_STATE_SELECTOR}), which draws the state without the reader's act.
   */
  readonly isHeldOn: boolean
  /** Whether the stop stands in a box that is `aria-hidden`: a picture, which Tab must never land on. */
  readonly isInPicture: boolean
  /** Whether the browser put the focus on a guard of the page's own, which moves it on at once and is no stop of the reader's. */
  readonly isGuard: boolean
  /** Whether the control has a label. */
  readonly hasLabel: boolean
}

/** What the page says of where a Tab stop stands, read once the browser has scrolled it to its place. */
interface StopPlace {
  /** Whether the control is hidden to a pixel or two, or at no opacity, so that a label draws it. */
  readonly isHidden: boolean
  /** The box the reader sees: the control's, or its label's where the control is hidden. */
  readonly box: {
    readonly left: number
    readonly top: number
    readonly right: number
    readonly bottom: number
  }
  /**
   * The control's own box, which the browser scrolls to: a hidden check box that fills its container (`.sp input.vh`)
   * is scrolled to by its own box, and not by the label's that draws it.
   */
  readonly ownBox: { readonly top: number; readonly bottom: number }
  /** The viewport the box is read in. */
  readonly viewport: { readonly width: number; readonly height: number }
  /** Whether the control, or what draws it, shows at the centre of one of its lines (a wrapped link has a box for each line). */
  readonly isReached: boolean
  /** The element that stands at the centre of the control's first line instead of it, as `<tag class="…">`; `null` when none does. */
  readonly covering: string | null
}

/**
 * Waits until the box of a control has not moved for three frames, or for a second at most.
 *
 * It runs in the page. A browser scrolls a focused control into view after the key (WebKit does so a frame later), and
 * a box read before that is not where the reader sees the control.
 *
 * @param control - The element that holds the focus.
 * @returns Nothing; the promise settles when the box has held still.
 *
 * @example
 * ```ts
 * await element.evaluate(waitUntilSettled)
 * ```
 */
async function waitUntilSettled(control: Element): Promise<void> {
  await new Promise<void>((resolve) => {
    let still = 0
    let last = ''
    const giveUp = setTimeout(resolve, 1_000)
    const frame = (): void => {
      const { left, top, width, height } = control.getBoundingClientRect()
      const now = `${String(left)},${String(top)},${String(width)},${String(height)}`
      still = now === last ? still + 1 : 0
      last = now
      // Three frames in the same place end the wait
      if (still >= 3) {
        clearTimeout(giveUp)
        resolve()
        return
      }
      requestAnimationFrame(frame)
    }
    frame()
  })
}

/**
 * Gives the label of a control, the one that draws it when the control is hidden.
 *
 * It runs in the page.
 *
 * @param control - The element that holds the focus.
 * @returns The label of a form control, `null` for any other element or a form control with no label.
 *
 * @example
 * ```ts
 * const label = await element.evaluateHandle(labelOf)
 * ```
 */
function labelOf(control: Element): Element | null {
  return control instanceof HTMLInputElement
    ? (control.labels?.[0] ?? control.closest('label'))
    : null
}

/**
 * Reads the name and the kind of a Tab stop.
 *
 * It runs in the page, where the tree can be asked.
 *
 * @param control - The element that holds the focus.
 * @param kind - The control's label, from {@link labelOf}, and the selector of a copy of a state held on by a class
 * ({@link HELD_STATE_SELECTOR}: read in the test, since a function that runs in the page uses nothing outside itself).
 * @returns The plain facts that {@link nameOf} and the walk judge in the test.
 *
 * @example
 * ```ts
 * const identity = await element.evaluate(readIdentity, { label, heldSelector: HELD_STATE_SELECTOR })
 * ```
 */
function readIdentity(
  control: Element,
  kind: { readonly label: Element | null; readonly heldSelector: string },
): StopIdentity {
  const { label, heldSelector } = kind
  return {
    tag: control.localName,
    id: control.id,
    className: control.getAttribute('class'),
    words: (
      control.getAttribute('aria-label') ??
      label?.textContent ??
      control.textContent
    )
      .replace(/\s+/gu, ' ')
      .trim()
      .slice(0, 30),
    // The class of a held-on state stands on the control, on its label or on a box round them
    isHeldOn: [control, label].some(
      (holder) => holder?.closest(heldSelector) instanceof Element,
    ),
    // A box that hides from a screen reader is a picture, and a picture has no stop
    isInPicture: [control, label].some(
      (holder) => holder?.closest('[aria-hidden="true"]') instanceof Element,
    ),
    isGuard: control.hasAttribute('data-base-ui-focus-guard'),
    hasLabel: label !== null,
  }
}

/**
 * Reads where a Tab stop stands: its box, the viewport, and what stands at the centre of its lines.
 *
 * It runs in the page, where the box and what stands at a point can be read. The box that counts is the one the reader
 * sees: a control hidden to a pixel (a check box behind its label) is drawn by its label.
 *
 * @param control - The element that holds the focus.
 * @param label - The control's label, from {@link labelOf}.
 * @returns The plain facts that {@link placeProblemsOf} judges in the test.
 *
 * @example
 * ```ts
 * const place = await element.evaluate(readPlace, label)
 * ```
 */
function readPlace(control: Element, label: Element | null): StopPlace {
  const own = control.getBoundingClientRect()
  const style = getComputedStyle(control)
  // A control clipped away (`clip: rect(0 0 0 0)`) draws nothing whatever its box measures: its label draws it
  const isClipped = /^rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)$/u.test(
    style.clip,
  )
  const isHidden =
    own.width < 4 || own.height < 4 || style.opacity === '0' || isClipped
  const standIn = isHidden && label !== null ? label : control
  const { left, top, right, bottom } = standIn.getBoundingClientRect()
  const hits = [...standIn.getClientRects()]
    .filter((line) => line.width > 0 && line.height > 0)
    .map((line) =>
      document.elementFromPoint(
        line.left + line.width / 2,
        line.top + line.height / 2,
      ),
    )
  const covering = hits.find((hit) => hit !== null) ?? null
  return {
    isHidden,
    box: { left, top, right, bottom },
    ownBox: { top: own.top, bottom: own.bottom },
    viewport: { width: innerWidth, height: innerHeight },
    // The control, or what draws it, must show at one of its own points
    isReached: hits.some(
      (hit) => hit !== null && (standIn.contains(hit) || control.contains(hit)),
    ),
    covering:
      covering === null
        ? null
        : `<${covering.localName} class="${covering.getAttribute('class') ?? ''}">`,
  }
}

/**
 * Names a Tab stop for a failure: its tag, id and classes, and the words that name it.
 *
 * @param identity - What the page says of the stop's name.
 * @returns The name, such as `<button#save.btn> "Save"`.
 *
 * @example
 * ```ts
 * nameOf({ tag: 'button', id: 'save', className: 'btn', words: 'Save' }) // => '<button#save.btn> "Save"'
 * ```
 */
function nameOf(
  identity: Pick<StopIdentity, 'tag' | 'id' | 'className' | 'words'>,
): string {
  const id = identity.id === '' ? '' : `#${identity.id}`
  const classes = (identity.className?.trim().split(/\s+/u) ?? [])
    .map((word) => `.${word}`)
    .join('')
  return `<${identity.tag}${id}${classes}> "${identity.words}"`
}

/**
 * Lists what is wrong with where a Tab stop stands: no label to draw it, outside the viewport, or covered.
 *
 * @param hasLabel - Whether the control has a label.
 * @param place - What the page says of where the stop stands.
 * @param roundingPx - How far a box may reach past the viewport, because a browser rounds a box to the pixel.
 * @returns One line for each problem, none when the stop is in place.
 *
 * @example
 * ```ts
 * placeProblemsOf(true, place, 1) // => ['it stands outside the 1280x720 viewport, at left 289.0, …']
 * ```
 */
function placeProblemsOf(
  hasLabel: boolean,
  place: StopPlace,
  roundingPx: number,
): string[] {
  // A control with nothing on the screen to carry it leaves the reader without a mark to look for, and its place says no more
  if (place.isHidden && !hasLabel) {
    return ['it is hidden and no label draws it']
  }
  const { left, top, right, bottom } = place.box
  const problems: string[] = []
  // The reader sees the whole box only when it lies inside the viewport
  if (
    left < -roundingPx ||
    top < -roundingPx ||
    right > place.viewport.width + roundingPx ||
    bottom > place.viewport.height + roundingPx
  ) {
    problems.push(
      `it stands outside the ${String(place.viewport.width)}x${String(place.viewport.height)} viewport, at left ${left.toFixed(1)}, top ${top.toFixed(1)}, right ${right.toFixed(1)}, bottom ${bottom.toFixed(1)}`,
    )
  }
  // No line of the control shows at its own point: name what stands there instead
  if (!place.isReached) {
    problems.push(
      place.covering === null
        ? 'its centre is outside the page'
        : `${place.covering} covers its centre`,
    )
  }
  return problems
}

/**
 * Takes the picture of the viewport as it is: still, with no motion and no caret, so that two pictures differ only
 * where the focus, or a held-on class, changes what is drawn.
 *
 * The whole viewport is compared, not the control's box: a mark may be drawn off the control, on a part of it that
 * spreads over its row (`after:absolute after:inset-0`), and a change anywhere in the viewport is a change the reader
 * sees. Taken at CSS scale (`scale: 'css'`), so high-DPI mobile devices compare the same CSS-pixel picture as desktop
 * windows instead of encoding 9x larger PNGs per Tab stop.
 *
 * @param page - The page with the stop.
 * @returns The picture's PNG.
 */
async function pictureOfViewport(page: Page): Promise<Buffer> {
  return page.screenshot({
    animations: 'disabled',
    caret: 'hide',
    scale: 'css',
  })
}

/**
 * Says whether the focus changes what the viewport shows: its picture with the focus on the stop against the picture
 * with the focus off it.
 *
 * It puts the focus back on the stop, so that the next Tab goes on from there.
 *
 * @param page - The page with the stop.
 * @param control - The element that holds the focus.
 * @returns Whether the stop draws a mark.
 */
async function showsAMark(
  page: Page,
  control: JSHandle<Element>,
): Promise<boolean> {
  const focused = await pictureOfViewport(page)
  await control.evaluate((element) => {
    // Only an HTML element has a blur() to take the focus off
    if (element instanceof HTMLElement) {
      element.blur()
    }
  })
  const blurred = await pictureOfViewport(page)
  await control.evaluate((element) => {
    // Only an HTML element has a focus() to put the focus back
    if (element instanceof HTMLElement) {
      element.focus({ preventScroll: true })
    }
  })
  return !focused.equals(blurred)
}

/**
 * Says whether a Tab scrolled the page for a stop that was in view already: the stop, before the page moved, lay
 * inside the viewport and clear of the document's scroll padding, so the browser had no reason to move the page.
 *
 * @param delta - How far the page scrolled on the Tab, in px (the scroll position after minus before).
 * @param place - Where the stop stands after the Tab, from {@link readPlace}.
 * @param padding - The document's scroll padding at the top, in px: a browser reveals a stop that lies inside it.
 * @returns The problem, as a line, or `null` when the page stood still or the stop was out of view.
 *
 * @example
 * ```ts
 * scrollProblemOf(182, place, 64) // => 'the page scrolled 182px on the Tab, though the stop (at 560 to 604px) was in view already'
 * ```
 */
function scrollProblemOf(
  delta: number,
  place: StopPlace,
  padding: number,
): string | null {
  // A page that stood still has no fault
  if (Math.abs(delta) < ROUNDING_PX) {
    return null
  }
  // The stop's place before the page moved: the page moved up by `delta`, so the stop was `delta` lower
  const topBefore = place.ownBox.top + delta
  const bottomBefore = place.ownBox.bottom + delta
  const wasInView =
    topBefore >= padding &&
    bottomBefore <= place.viewport.height - padding &&
    place.ownBox.bottom - place.ownBox.top > 0
  return wasInView
    ? `the page scrolled ${delta.toFixed(0)}px on the Tab, though the stop (at ${topBefore.toFixed(0)} to ${bottomBefore.toFixed(0)}px) was in view already`
    : null
}

/**
 * Presses Tab and takes the element that holds the focus, so long as it is a new stop of the page.
 *
 * @param page - The page, whole.
 * @param visited - The stops already reached; the new one is added to it.
 * @returns The element, or `null` when the focus left the page for the browser, is on the page itself, or has come
 * round again to a stop it was at.
 */
async function tabToNextStop(
  page: Page,
  visited: JSHandle<Element>[],
): Promise<JSHandle<Element> | null> {
  await pressTab(page)
  const element = (
    await page.evaluateHandle(() => document.activeElement)
  ).asElement()
  // The focus has left the page for the browser
  if (element === null) {
    return null
  }
  const isPageItself = await element.evaluate(
    (active) => active === document.body || active === document.documentElement,
  )
  const hasBeenHere = await element.evaluate(
    (active, before) => before.includes(active),
    visited,
  )
  // The focus is back on the page itself, or round again to a stop it was at
  if (isPageItself || hasBeenHere) {
    return null
  }
  visited.push(element)
  return element
}

/** One `overflow: hidden` box recorded before a Tab, to detect focus scrolling along a hidden axis. */
interface HiddenBoxScroll {
  readonly element: Element
  readonly left: number
  readonly top: number
  readonly hidesX: boolean
  readonly hidesY: boolean
}

/**
 * Records the scroll offsets of every box on the page whose `overflow-x` or `overflow-y` is `hidden`: those axes are
 * programmatic scroll containers that focus can silently scroll out of shape (`overflow: clip` cannot scroll).
 *
 * It runs in the page.
 *
 * @returns One entry for each box with `overflow-x: hidden` or `overflow-y: hidden`.
 */
function snapshotHiddenScrolls(): HiddenBoxScroll[] {
  const boxes: HiddenBoxScroll[] = []
  // Check every element of the body for `overflow: hidden` on either axis
  for (const element of document.body.querySelectorAll('*')) {
    const { overflowX, overflowY } = getComputedStyle(element)
    const hidesX = overflowX === 'hidden'
    const hidesY = overflowY === 'hidden'
    // Only `overflow: hidden` can scroll on focus; `overflow: clip` clips visually without scrolling
    if (hidesX || hidesY) {
      boxes.push({
        element,
        left: element.scrollLeft,
        top: element.scrollTop,
        hidesX,
        hidesY,
      })
    }
  }
  return boxes
}

/**
 * Reports any box recorded before a Tab that scrolled along an axis whose overflow is `hidden` (`overflow-x: auto;
 * overflow-y: hidden` scrolling sideways is allowed; scrolling along the hidden axis is not).
 *
 * It runs in the page.
 *
 * @param snapshots - The boxes recorded by {@link snapshotHiddenScrolls}.
 * @param roundingPx - How many pixels of drift count as a scroll.
 * @returns One line for each box that scrolled along a hidden axis.
 */
function readHiddenScrollProblems(
  snapshots: readonly HiddenBoxScroll[],
  roundingPx: number,
): string[] {
  const problems: string[] = []
  // Compare each recorded box's current scroll offsets against its offsets before the Tab
  for (const snapshot of snapshots) {
    const dx = snapshot.hidesX ? snapshot.element.scrollLeft - snapshot.left : 0
    const dy = snapshot.hidesY ? snapshot.element.scrollTop - snapshot.top : 0
    // Any non-zero scroll along an `overflow: hidden` axis means the box should use `overflow: clip`
    if (Math.abs(dx) >= roundingPx || Math.abs(dy) >= roundingPx) {
      const id = snapshot.element.id === '' ? '' : `#${snapshot.element.id}`
      const classes = Array.from(snapshot.element.classList)
        .slice(0, 3)
        .map((word) => `.${word}`)
        .join('')
      problems.push(
        `<${snapshot.element.localName}${id}${classes}> has overflow: hidden and scrolled (${dx.toFixed(0)}px, ${dy.toFixed(0)}px) on the Tab (use overflow: clip)`,
      )
    }
  }
  return problems
}

/**
 * Finds the box round a Tab stop, the stop itself among them, that scrolls and whose place in the Tab order its author
 * left unset: Firefox makes
 * such a box a Tab stop of its own, before the controls in it, where Chromium and WebKit leave a box that holds a control
 * out (`DESIGN.md`, "A box of a specimen that scrolls is no Tab stop of its own"). Firefox's own ring round the box is a
 * mark, the box lies in the window and its centre shows one of its own controls, so its stop passed every other test of
 * the walk (#1097). Read round every stop, the box is found in each engine, so that a pull request's Chromium run fails
 * on it and not the daily run of Firefox alone.
 *
 * It runs in the page. The boxes go up to the page's body: the page itself scrolls in the window, and its scroller is no
 * box of the specimen.
 *
 * @param stop - The element that holds the focus.
 * @param authoredTabOrder - The selector of the elements whose place in the Tab order their author set
 * ({@link AUTHORED_TAB_ORDER}: read in the test, since a function that runs in the page uses nothing outside itself).
 * @returns The innermost such box, or `null` when none stands round the stop.
 */
function scrollingBoxOf(
  stop: Element,
  authoredTabOrder: string,
): Element | null {
  const boxes: Element[] = []
  // Each box from the stop up to the page's body
  for (
    let box: Element | null = stop;
    box !== null && box !== document.body;
    box = box.parentElement
  ) {
    boxes.push(box)
  }
  return (
    boxes.find((box) => {
      const style = getComputedStyle(box)
      const ranges: [string, number][] = [
        [style.overflowX, box.scrollWidth - box.clientWidth],
        [style.overflowY, box.scrollHeight - box.clientHeight],
      ]
      // A box scrolls on an axis that lets the reader scroll it and whose content is longer than the box
      const scrolls = ranges.some(
        ([overflow, range]) => /^(?:auto|scroll)$/u.test(overflow) && range > 0,
      )
      return scrolls && !box.matches(authoredTabOrder)
    }) ?? null
  )
}

/**
 * Says what is wrong with the box round a Tab stop that scrolls and whose place in the Tab order its author left unset,
 * once for each box of a
 * walk: the stops inside it share the one fault.
 *
 * @param element - The element that holds the focus.
 * @param namedBoxes - The boxes the walk has named already; a box named now is added to it.
 * @returns The problem, as a line, or `null` when no such box stands round the stop or the walk has named it.
 */
async function scrollingBoxProblemOf(
  element: JSHandle<Element>,
  namedBoxes: JSHandle<Element>[],
): Promise<string | null> {
  const box = (
    await element.evaluateHandle(scrollingBoxOf, AUTHORED_TAB_ORDER)
  ).asElement()
  // No box of that kind stands round the stop, or one stop in it has named it
  if (
    box === null ||
    (await box.evaluate((found, before) => before.includes(found), namedBoxes))
  ) {
    return null
  }
  namedBoxes.push(box)
  const identity = await box.evaluate(readIdentity, {
    label: null,
    heldSelector: HELD_STATE_SELECTOR,
  })
  return `the box ${nameOf(identity)} round it scrolls and its author set no place for it in the Tab order: Firefox stops on that box before the controls in it (give it tabindex="-1", or tabindex="0" when it holds no control and the keys must scroll it)`
}

/**
 * Judges one stop the focus has just reached: its mark, its place, its cover, whether it is a held-on copy, whether
 * the Tab scrolled the page for it, whether it scrolled any `overflow: hidden` ancestor, and whether a box round it
 * scrolls with no Tab stop an author made.
 *
 * @param page - The page.
 * @param element - The element that holds the focus.
 * @param scrollBefore - The page's scroll position before the Tab, in px.
 * @param hiddenBefore - The `overflow: hidden` boxes recorded before the Tab.
 * @param namedBoxes - The boxes that scroll with no Tab stop an author made, which the walk has named already.
 * @returns Whether the stop is a guard of the page's own (no stop of the reader's), its name and what is wrong with it.
 */
async function examineStop(
  page: Page,
  element: JSHandle<Element>,
  scrollBefore: number,
  hiddenBefore: JSHandle<HiddenBoxScroll[]>,
  namedBoxes: JSHandle<Element>[],
): Promise<{ isGuard: boolean; name: string; found: string[] }> {
  await element.evaluate(waitUntilSettled)
  const label = await element.evaluateHandle(labelOf)
  const identity = await element.evaluate(readIdentity, {
    label,
    heldSelector: HELD_STATE_SELECTOR,
  })
  // A guard of the page's own passes the focus on, so that it is no stop of the reader's
  if (identity.isGuard) {
    return { isGuard: true, name: '', found: [] }
  }
  const place = await element.evaluate(readPlace, label)
  const found = placeProblemsOf(identity.hasLabel, place, ROUNDING_PX)
  // A copy of a state held on by its class is a picture, whichever state it is: Tab landing on it is a stop that does nothing
  if (identity.isHeldOn) {
    found.push(
      'it is a copy of a state held on by its class (hover, focus, press or drag), which is a picture and never a Tab stop (make it inert)',
    )
  }
  // A key's sample and every other box that is aria-hidden is a picture too: a stop in it is a stop on nothing
  if (identity.isInPicture) {
    found.push(
      'it stands in an aria-hidden box, which is a picture and never holds a Tab stop (make it inert)',
    )
  }
  const scrolledBy = await page.evaluate(() => scrollY)
  const scrolledOverStop = scrollProblemOf(
    scrolledBy - scrollBefore,
    place,
    await page.evaluate(
      () =>
        Number.parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingTop,
        ) || 0,
    ),
  )
  // A page that scrolled for a stop that was in view already moved under the reader's eyes for nothing
  if (scrolledOverStop !== null) {
    found.push(scrolledOverStop)
  }
  const hiddenScrolled = await hiddenBefore.evaluate(
    readHiddenScrollProblems,
    ROUNDING_PX,
  )
  // An `overflow: hidden` container that scrolled on focus shifts its contents out of place with no scrollbar
  if (hiddenScrolled.length > 0) {
    found.push(...hiddenScrolled)
  }
  const scrollingBox = await scrollingBoxProblemOf(element, namedBoxes)
  // A box round the stop that scrolls, and whose place in the Tab order its author left unset, is a stop in Firefox
  if (scrollingBox !== null) {
    found.push(scrollingBox)
  }
  // A box that is off the screen or covered shows no mark whatever it draws, and its picture would say no more
  if (found.length === 0 && !(await showsAMark(page, element))) {
    found.push('the focus changes nothing that the page draws')
  }
  return { isGuard: false, name: nameOf(identity), found }
}

/**
 * Tabs through the open page, once round, and lists what is wrong with each stop: its mark, its place and its cover.
 *
 * It ends when the focus leaves the page, comes back to a stop it has been at, or has gone through {@link MOST_STOPS}
 * stops (that is a fault of its own: a page that holds the focus).
 *
 * @param page - The page, whole, with the focus still on the document.
 * @returns How many stops the page has, and what is wrong with them, one line for each.
 *
 * @example
 * ```ts
 * await walkTabStops(page) // => { stops: 8, problems: ['stop 1 <button.btn.ring-none> "Save": the focus changes nothing that it draws'] }
 * ```
 */
async function walkTabStops(
  page: Page,
): Promise<{ stops: number; problems: string[] }> {
  const visited: JSHandle<Element>[] = []
  const namedBoxes: JSHandle<Element>[] = []
  const problems: string[] = []
  let stops = 0
  // One Tab for each stop, up to the most a specimen has
  for (let tab = 0; tab < MOST_STOPS; tab++) {
    const scrollBefore = await page.evaluate(() => scrollY)
    const hiddenBefore = await page.evaluateHandle(snapshotHiddenScrolls)
    const element = await tabToNextStop(page, visited)
    // The focus left the page, or came round to a stop it was at
    if (element === null) {
      await hiddenBefore.dispose()
      return { stops, problems }
    }
    const stop = await examineStop(
      page,
      element,
      scrollBefore,
      hiddenBefore,
      namedBoxes,
    )
    await hiddenBefore.dispose()
    // A guard is no stop of the reader's, and counts for nothing
    if (!stop.isGuard) {
      stops += 1
      problems.push(
        ...stop.found.map(
          (problem) => `stop ${String(stops)} ${stop.name}: ${problem}`,
        ),
      )
    }
  }
  problems.push(
    `the focus went through ${String(MOST_STOPS)} stops and did not leave the page`,
  )
  return { stops, problems }
}

/**
 * Opens a specimen page and waits until its specimen runs: a rule read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}

// Each window in turn
for (const viewport of WINDOWS) {
  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    test(`every Tab stop of a specimen page shows the focus, lies in the viewport and is not covered, in a ${viewport.name} window (${part.name})`, async ({
      page,
    }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      // The marks are read as they stand: for this reader nothing eases in or moves
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      })
      const found: string[] = []
      let stopsOfPart = 0

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        const walked = await walkTabStops(page)
        stopsOfPart += walked.stops
        found.push(
          ...walked.problems.map((problem) => `${address}, ${problem}`),
        )
      }

      // Assert
      expect(SPECIMEN_PAGES).toEqual(
        expect.arrayContaining([
          '/specimens/checkbox--states',
          '/specimens/focus-ring--states',
          '/specimens/modal--confirm',
        ]),
      )
      // A walk that reached no stop would pass on every page
      expect(stopsOfPart).toBeGreaterThan(0)
      expect(found).toEqual([])
    })
  }
}

test('the walk reports a Tab stop whose focus ring is taken off, a copy of a state held on that Tab lands on and a stop in an aria-hidden box, and passes a ringed stop and held-on copies that are inert', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <style>
      button { margin: 8px; }
      #ringed:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
      #bare:focus-visible { outline: none; }
      .is-focus, .is-hover, .is-active { outline: 3px solid #7cb7ff; outline-offset: 2px; }
    </style>
    <button id="ringed">Ringed</button>
    <button id="bare">Bare</button>
    <button id="held" class="is-focus">Held on and reachable</button>
    <button id="held-inert" class="is-focus" inert>Held on and inert</button>
    <button id="hover-held" class="is-hover">Hover held on and reachable</button>
    <a id="press-held" class="is-active" href="#top">Press held on and reachable</a>
    <button id="hover-inert" class="is-hover" inert>Hover held on and inert</button>
    <div id="sample" aria-hidden="true"><button id="in-sample">In a sample</button></div>
  `)

  // Act
  const walked = await walkTabStops(page)

  // Assert
  expect(walked).toEqual({
    stops: 6,
    problems: [
      'stop 2 <button#bare> "Bare": the focus changes nothing that the page draws',
      'stop 3 <button#held.is-focus> "Held on and reachable": it is a copy of a state held on by its class (hover, focus, press or drag), which is a picture and never a Tab stop (make it inert)',
      'stop 4 <button#hover-held.is-hover> "Hover held on and reachable": it is a copy of a state held on by its class (hover, focus, press or drag), which is a picture and never a Tab stop (make it inert)',
      'stop 5 <a#press-held.is-active> "Press held on and reachable": it is a copy of a state held on by its class (hover, focus, press or drag), which is a picture and never a Tab stop (make it inert)',
      'stop 6 <button#in-sample> "In a sample": it stands in an aria-hidden box, which is a picture and never holds a Tab stop (make it inert)',
    ],
  })
})

test('the walk reports a page that scrolled on a Tab for a stop that was in view already, and passes one that scrolled for a stop out of view', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      :root { scroll-padding-block: 64px; }
      body { margin: 0; height: 2400px; }
      button { position: absolute; left: 8px; }
      button:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
      #near { top: 150px; }
      #margined { top: 300px; scroll-margin-block-end: 400px; }
      #far { top: 1800px; }
    </style>
    <button id="near">Near</button>
    <button id="margined">Margined</button>
    <button id="far">Far</button>
  `)

  // Act
  const walked = await walkTabStops(page)

  // Assert
  expect(walked.stops).toBe(3)
  expect(walked.problems).toEqual([
    expect.stringMatching(
      /^stop 2 <button#margined> "Margined": the page scrolled \d+px on the Tab, though the stop \(at 300 to \d+px\) was in view already$/u,
    ),
  ])
})

test('the walk reports a Tab stop that something covers, a stop outside the viewport, and a hidden input that no label draws', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  // The viewport line makes a phone's browser lay the page out 800 px wide, as a desktop's does: with none a phone
  // lays it out 980 px wide and the walk names that width
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      button:focus-visible, input:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
      #covered { position: absolute; top: 200px; left: 200px; }
      .veil { position: fixed; top: 180px; left: 180px; width: 200px; height: 100px; }
      #far { position: fixed; top: 3000px; left: 0; }
      .vh { position: absolute; top: 400px; left: 400px; width: 1px; height: 1px; clip: rect(0 0 0 0); }
    </style>
    <button id="covered">Covered</button>
    <div class="veil"></div>
    <button id="far">Far</button>
    <input id="lonely" class="vh" type="checkbox" aria-label="Lonely">
  `)

  // Act
  const walked = await walkTabStops(page)

  // Assert
  expect(walked.stops).toBe(3)
  expect(walked.problems).toEqual([
    'stop 1 <button#covered> "Covered": <div class="veil"> covers its centre',
    expect.stringMatching(
      /^stop 2 <button#far> "Far": it stands outside the 800x600 viewport, at left 0\.0, top 3000\.0,/u,
    ),
    'stop 2 <button#far> "Far": its centre is outside the page',
    'stop 3 <input#lonely.vh> "Lonely": it is hidden and no label draws it',
  ])
})

test('the walk reports a box that scrolls round its controls with no tabindex of its own, which Firefox stops on before them, once, and passes the same box with tabindex="-1" and a box of words with tabindex="0" (#1097)', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      .box { width: 240px; height: 80px; overflow-y: auto; margin-bottom: 16px; }
      button { display: block; height: 40px; margin: 4px; }
      button:focus-visible, .box:focus-visible { outline: 3px solid #7cb7ff; outline-offset: -3px; }
    </style>
    <div id="bare-box" class="box"><button id="first">First</button><button id="second">Second</button><button id="third">Third</button></div>
    <div id="quiet-box" class="box" tabindex="-1"><button id="fourth">Fourth</button><button id="fifth">Fifth</button><button id="sixth">Sixth</button></div>
    <div id="words-box" class="box" tabindex="0" aria-label="Terms"><p>One line of terms.</p><p>Another line of terms.</p><p>A third line of terms.</p><p>A fourth line of terms.</p></div>
  `)

  // Act
  const walked = await walkTabStops(page)

  // Assert
  // Firefox stops on the bare box itself first, Chromium and WebKit on its first button: either stop names the box
  expect(walked.problems).toEqual([
    expect.stringMatching(
      /^stop 1 <(?:div#bare-box\.box|button#first)> "(?:FirstSecondThird|First)": the box <div#bare-box\.box> "FirstSecondThird" round it scrolls and its author set no place for it in the Tab order: Firefox stops on that box before the controls in it \(give it tabindex="-1", or tabindex="0" when it holds no control and the keys must scroll it\)$/u,
    ),
  ])
})

test('the walk reports an overflow: hidden box that scrolls when Tab focuses a control inside it, and passes the same box with overflow: clip', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      * { scroll-padding: 64px; }
      .frame { position: relative; width: 320px; height: 140px; padding: 16px; box-sizing: border-box; border: 1px solid #555; margin-bottom: 16px; }
      .frame::before { content: ''; position: absolute; inset: -30% -15% -60% -15%; pointer-events: none; }
      #hidden-box { overflow: hidden; }
      #clip-box { overflow: clip; }
      button { position: relative; margin-top: 76px; }
      button:focus-visible { outline: 3px solid #7cb7ff; outline-offset: 2px; }
    </style>
    <div id="hidden-box" class="frame"><button id="in-hidden">In hidden</button></div>
    <div id="clip-box" class="frame"><button id="in-clip">In clip</button></div>
  `)

  // Act
  const walked = await walkTabStops(page)

  // Assert
  expect(walked.stops).toBe(2)
  expect(walked.problems).toEqual([
    expect.stringMatching(
      /^stop 1 <button#in-hidden> "In hidden": <div#hidden-box\.frame> has overflow: hidden and scrolled \(-?\d+px, -?\d+px\) on the Tab \(use overflow: clip\)$/u,
    ),
  ])
})
