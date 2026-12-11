import type { Page } from '@playwright/test'

/**
 * The reads of what a press does to a specimen page (`DESIGN.md`, "Specimens", the rules "A link that leads inside a
 * specimen does not scroll the page", "A press moves nothing under the pointer" and "Focus never falls to the page
 * body"). {@link readPresses} presses each shown link to a place of the page, or each shown control (a check box or radio
 * that its label draws is pressed through that label), the way a reader does (a mouse at a laptop's width, a finger at a
 * phone's), and says which presses threw the thing pressed away from under the pointer, scrolled the window, left another
 * control that takes something away under the pointer, or took the control away with the focus left on the page body.
 *
 * The reads that run in the browser are small function declarations that use nothing outside themselves but one
 * another: {@link inPage} sends the source of every one of them to the page and calls one there, as
 * `tests/site/specimen-fit.ts` does.
 */

/** How far a press may move a link, or the window, in px: a link that moves more has left the screen under the pointer. */
const LARGEST_MOVE_PX = 40

/**
 * How far a press may move a control that stays, in px, before the point of the press must still lie inside it: a press
 * sinks a button a pixel or two and a transition is a few px short of its end at the moment of the read, and a control
 * that has moved more than this and no longer holds the point has left from under the pointer.
 */
const LARGEST_SETTLING_MOVE_PX = 8

/** How long the page has to answer a press before it is read again, in ms. */
const SETTLE_MS = 100

/** What a press is made with: a mouse at a laptop's width, a finger at a phone's. */
export type PressMode = 'mouse' | 'finger'

/** What a pass presses: the links to a place of the page, or the controls (buttons, summaries, fields). */
type PressKind = 'links' | 'controls'

/** What a read of a page's presses holds. */
interface PressRead {
  /** One line for each press that moved what was pressed, scrolled the window, or left a destructive control under the pointer. */
  readonly faults: string[]
  /** How many presses were made. */
  pressed: number
  /** One line for each shown control that could not be pressed on the page as it arrives (a layer lies over it). */
  readonly left: string[]
}

/** What the page says of a control that it is about to be pressed. */
type Prepared =
  | {
      readonly state: 'ready'
      readonly pointLeftPx: number
      readonly pointTopPx: number
      readonly topPx: number
      readonly scrollTopPx: number
      readonly description: string
    }
  | { readonly state: 'left'; readonly why: string }

/** What the page says of a press once it has had {@link SETTLE_MS} to answer. */
interface Answered {
  /** Whether the press loaded another document, which has no mark left. */
  readonly isNavigated: boolean
  /** Whether the pressed element is gone or no longer drawn. */
  readonly isGone: boolean
  /** The top of the pressed element, in px from the window's top, or 0 when it is gone. */
  readonly topPx: number
  /** Whether the point of the press still lies inside the pressed element. */
  readonly holdsPoint: boolean
  /** How far the window is scrolled, in px. */
  readonly scrollTopPx: number
  /** The other control that takes something away and lies under the point of the press, none when no other does. */
  readonly destructiveUnder: string | null
}

/** What one press left of the page. */
type Outcome =
  | { readonly state: 'left'; readonly why: string }
  | {
      readonly state: 'pressed'
      readonly faults: string[]
      readonly isNavigated: boolean
    }

/**
 * Collapses the white space of a text to single spaces.
 *
 * @param text - The text, or nothing.
 * @returns The words, trimmed.
 */
function wordsOf(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/gu, ' ').trim()
}

/**
 * Names a control the way a reader or a screen reader would: its label, its own words, then its title, its value and
 * its placeholder.
 *
 * @param element - The control.
 * @returns The name, or an empty text for a control with none.
 */
function pressNameOf(element: Element): string {
  const labelled = (element.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/u)
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ')
  const field = element instanceof HTMLInputElement ? element : null
  return (
    [
      element.getAttribute('aria-label'),
      labelled,
      field?.labels?.[0]?.textContent,
      element.textContent,
      element.getAttribute('title'),
      field?.value,
      element.getAttribute('placeholder'),
    ]
      .map(wordsOf)
      .find((name) => name !== '') ?? ''
  )
}

/**
 * Describes an element for a line to read: its tag and its first classes, then the words that name it.
 *
 * @param element - The element.
 * @returns For example `button.btn "Remove"`.
 */
function pressDescription(element: Element): string {
  const place = [
    element.localName,
    ...Array.from(element.classList).slice(0, 2),
  ]
  return `${place.join('.')} "${pressNameOf(element).slice(0, 30)}"`
}

/**
 * Tells whether a control is drawn where a reader can reach it: it has a box, is not hidden by its style or its
 * opacity, and stands in no `inert` or `aria-hidden` picture.
 *
 * @param element - The control.
 * @returns Whether a press can land on it.
 */
function isShownForPress(element: Element): boolean {
  const box = element.getBoundingClientRect()
  return (
    box.width > 0 &&
    box.height > 0 &&
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    element.closest('[inert], [aria-hidden="true"]') === null
  )
}

/**
 * Says what a control that a press reaches is: a button, a summary, a field, or a part that says it is one.
 *
 * @returns A selector.
 */
function controlSelector(): string {
  return [
    'button',
    '[role="button"]',
    'summary',
    'input:not([type="hidden"]):not([type="file"]):not([type="color"])',
    'select',
    'textarea',
    '[role="tab"]',
    '[role="switch"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="menuitem"]',
  ].join(', ')
}

/**
 * Says what a reader presses for a control: the control itself where it is drawn, or the label that draws it. A check box
 * or a radio that a static specimen hides (`.sp input.vh`: an input at no opacity over its label, which takes no pointer)
 * is drawn by its label, a chip or a pill, and a reader presses that label; the press reads it, so that a chip whose
 * press moves it from under the pointer is found (the CSS grid specimen's Filter chips, `pr566-dr-101`).
 *
 * @param element - A link, or a control of {@link controlSelector}.
 * @returns The link or the control, the shown label that stands for a hidden input, or none when neither is drawn.
 */
function pressTargetOf(element: Element): Element | null {
  // A control drawn where a reader can reach it is pressed itself
  if (isShownForPress(element)) {
    return element
  }
  const label =
    element instanceof HTMLInputElement ? (element.labels?.[0] ?? null) : null
  // A hidden input's label is pressed in its place, when the label itself is drawn
  return label !== null && isShownForPress(label) ? label : null
}

/**
 * Marks each shown link to a place of the page (or each shown control) with its number, so that a press that takes one
 * away or adds one leaves the others where they were counted. A control that its label draws is marked by that label
 * ({@link pressTargetOf}). A link that says its scroll is the subject (`data-scrolls-by-design` with its reason, on the
 * link or the control itself; a mark on a box above it exempts nothing) is left out, and so is a control that the browser
 * disables: it takes no press.
 *
 * It marks the document too, so that a press that loads another one is told from one that does not.
 *
 * @param kind - The links to a place on the page, or the controls.
 * @returns How many are marked.
 */
function tagForPress(kind: PressKind): number {
  document.documentElement.setAttribute('data-press-read-page', '')
  const candidates = Array.from(
    document.querySelectorAll(
      kind === 'links' ? 'a[href^="#"]' : controlSelector(),
    ),
  ).filter(
    (element) =>
      !element.matches(':disabled') &&
      !element.matches(
        '[data-scrolls-by-design]:not([data-scrolls-by-design=""])',
      ),
  )
  const found = new Set<Element>()
  // Each one is pressed where a reader presses it: itself, or the label that draws it (a link is never an input)
  for (const element of candidates) {
    const target = pressTargetOf(element)
    // A control that nothing on the screen stands for takes no press
    if (target !== null) {
      found.add(target)
    }
  }
  // Each one carries its place in the list, which no press of another can change
  Array.from(found).forEach((element, index) => {
    element.setAttribute('data-press-read', String(index))
  })
  return found.size
}

/**
 * Finds the fields of a gate: the fields whose label says what to type to go on ("Type ledger-notes to name the
 * project"), as a confirmation that asks for a name or a phrase has them.
 *
 * @returns The number of each marked field with the words its label asks for.
 */
function gateFieldsOf(): { index: number; text: string }[] {
  const gates: { index: number; text: string }[] = []
  // Each marked text field whose label begins with the words "Type … to"
  for (const field of document.querySelectorAll(
    'input[data-press-read], textarea[data-press-read]',
  )) {
    const asked = /^Type (.+?) to\b/u.exec(pressNameOf(field))
    // The words between "Type" and "to" are what the gate wants
    if (asked?.[1] !== undefined) {
      gates.push({
        index: Number(field.getAttribute('data-press-read')),
        text: asked[1],
      })
    }
  }
  return gates
}

/**
 * Waits for the page to draw some frames, so that what a scroll or a press set going has been laid out.
 *
 * @param count - How many frames.
 * @returns Nothing, when they have been drawn.
 */
async function frames(count: number): Promise<void> {
  // One frame at a time
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
  }
}

/**
 * Reads the current height of every `<details>` element on the page, joined into one string for frame-to-frame comparison.
 *
 * @returns The heights separated by commas, or an empty string when the page has no `<details>`.
 */
function detailsHeights(): string {
  return Array.from(document.querySelectorAll('details'), (element) =>
    element.getBoundingClientRect().height.toFixed(1),
  ).join(',')
}

/**
 * Waits until the animations of the page that end by themselves have ended, or until `limit` milliseconds are over, so
 * that the next press is made on a page at rest: a dialog that the press before closed has left, and a box that was
 * sliding has stopped. Also waits for any `<details>` whose `::details-content` grid track is still folding, since
 * Chromium's `document.getAnimations()` does not list transitions on UA shadow pseudo-elements. An animation that a
 * scroll drives (`animation-timeline: view()` or `scroll()`) runs for as long as its box can scroll and never ends on a
 * clock (`DESIGN.md`, "Focus and motion"), so it is left out, as `arrival-settled.ts` leaves it out: waited for, it held
 * every press of the four specimens that run one to the limit, twice (issue #709).
 *
 * @param limit - The longest to wait, in ms.
 * @returns Nothing, when the animations have ended or the time is over.
 */
async function animationsEnd(limit: number): Promise<void> {
  const deadline = performance.now() + limit
  const ending = document
    .getAnimations()
    // An animation that repeats for ever, or that a scroll drives (its timeline has a source), is never waited for
    .filter(
      (animation) =>
        animation.effect?.getComputedTiming().endTime !== Infinity &&
        !(animation.timeline && 'source' in animation.timeline),
    )
    .map(async (animation) => {
      try {
        await animation.finished
      } catch {
        // An animation that was cancelled has ended too
      }
    })
  await Promise.race([
    Promise.all(ending),
    new Promise((resolve) => {
      setTimeout(resolve, limit)
    }),
  ])
  // Wait for any `<details>::details-content` fold transition to settle before the next press
  let previous = detailsHeights()
  // Skip frame polling when the page has no `<details>` elements
  if (previous === '') {
    return
  }
  // Keep stepping frames while any `<details>` height is still moving, up to the time limit
  while (performance.now() < deadline) {
    await frames(1)
    const current = detailsHeights()
    // Stop once two consecutive frames report the same heights
    if (current === previous) {
      return
    }
    previous = current
  }
}

/**
 * Tells whether the thing at a point is the control that a press there is meant for: the control itself, a part of
 * it, or the label that stands for it.
 *
 * @param hit - What the page answers at the point.
 * @param control - The control.
 * @returns Whether the press reaches the control.
 */
function isTheControlAt(hit: Element | null, control: Element): boolean {
  return (
    hit !== null &&
    (control.contains(hit) || hit.closest('label')?.control === control)
  )
}

/**
 * Tells whether a point lies inside the window, where a press can be made.
 *
 * @param pointLeftPx - Px from the window's left.
 * @param pointTopPx - Px from the window's top.
 * @returns Whether the window holds the point.
 */
function isInsideWindow(pointLeftPx: number, pointTopPx: number): boolean {
  return (
    pointLeftPx >= 0 &&
    pointTopPx >= 0 &&
    pointLeftPx <= window.innerWidth &&
    pointTopPx <= window.innerHeight
  )
}

/**
 * Says why a press at the middle of a control would not reach it: the point lies outside the window (a scroller that
 * cannot take the control there) or another element lies over it.
 *
 * @param control - The control, scrolled to the middle of the window.
 * @param pointLeftPx - Where the press would be made, in px from the window's left.
 * @param pointTopPx - Where the press would be made, in px from the window's top.
 * @returns The reason, or none when the press reaches the control.
 */
function whyNotPressable(
  control: Element,
  pointLeftPx: number,
  pointTopPx: number,
): string | null {
  const hit = document.elementFromPoint(pointLeftPx, pointTopPx)
  // A point outside the window cannot be pressed
  if (!isInsideWindow(pointLeftPx, pointTopPx) || hit === null) {
    return 'it lies outside the window'
  }
  // A layer over the control takes the press
  return isTheControlAt(hit, control)
    ? null
    : `${pressDescription(hit)} lies over it`
}

/**
 * Gives the check box or radio that a marked control is, or that the label marked in its place draws: the choice a press
 * of it changes.
 *
 * @param control - A marked control.
 * @returns The input of the choice, or none for a control that is no check box or radio.
 */
function choiceOf(control: Element): HTMLInputElement | null {
  const input = control instanceof HTMLLabelElement ? control.control : control
  return input instanceof HTMLInputElement &&
    (input.type === 'radio' || input.type === 'checkbox')
    ? input
    : null
}

/**
 * Notes the choice that a press is about to change, so that {@link restoreChoice} puts it back once the press is read:
 * the radio of the group that is chosen now, or the check box with its state, takes `data-press-restore`. A choice's
 * press is then judged on the page with the choices it arrived with, never on the choices of the presses before it: the
 * CSS grid specimen's Filter chips moved 72px from its first three columns, and no row at all after the read had pressed
 * its six-column chip (`pr566-dr-101`).
 *
 * @param control - The marked control about to be pressed.
 */
function noteChoice(control: Element): void {
  const input = choiceOf(control)
  // A control that is no choice has nothing to put back
  if (input === null) {
    return
  }
  // A check box keeps its own state
  if (input.type === 'checkbox') {
    input.setAttribute('data-press-restore', String(input.checked))
    return
  }
  const group =
    input.name === ''
      ? [input]
      : Array.from(
          (input.form ?? document).querySelectorAll(
            `input[type="radio"][name="${CSS.escape(input.name)}"]`,
          ),
        )
  // The radio of the group that is chosen now is chosen again after the press
  group
    .find((radio) => radio instanceof HTMLInputElement && radio.checked)
    ?.setAttribute('data-press-restore', 'true')
}

/**
 * Puts back the choice that {@link noteChoice} noted, by a click in the page: the radio chosen before is chosen again,
 * and a check box takes its state again.
 *
 * @returns Nothing, once the inputs are clicked.
 */
function restoreChoice(): void {
  // Each noted input, once
  for (const input of document.querySelectorAll('[data-press-restore]')) {
    const wasChecked = input.getAttribute('data-press-restore') === 'true'
    input.removeAttribute('data-press-restore')
    // Only a choice that the press changed is clicked back
    if (input instanceof HTMLInputElement && input.checked !== wasChecked) {
      input.click()
    }
  }
}

/**
 * Scrolls a marked control to the middle of the window, as a reader brings a control to hand, and says where to press.
 * A choice that the press will change is noted ({@link noteChoice}).
 *
 * It says why not when the control cannot be pressed now: an earlier press took it away, it lies under a layer, or it
 * lies outside the window although it has been scrolled to the middle (a scroller that cannot take it there).
 *
 * @param index - The control's number, from {@link tagForPress}.
 * @returns The point to press with the control's top and the window's scroll, or why it is left.
 */
async function prepareToPress(index: number): Promise<Prepared> {
  await animationsEnd(600)
  const control = document.querySelector(`[data-press-read="${String(index)}"]`)
  // A press before took it out of the page, or out of sight
  if (control === null || !isShownForPress(control)) {
    return { state: 'left', why: 'it is gone or no longer drawn' }
  }
  control.scrollIntoView({
    block: 'center',
    inline: 'center',
    behavior: 'instant',
  })
  await frames(2)
  // The first line of a link that wraps is where a finger lands
  const box = control.getClientRects()[0] ?? control.getBoundingClientRect()
  const pointLeftPx = box.left + box.width / 2
  const pointTopPx = box.top + box.height / 2
  const why = whyNotPressable(control, pointLeftPx, pointTopPx)
  // A control that the press would not reach is left
  if (why !== null) {
    return { state: 'left', why }
  }
  noteChoice(control)
  return {
    state: 'ready',
    pointLeftPx,
    pointTopPx,
    topPx: control.getBoundingClientRect().top,
    scrollTopPx: window.scrollY,
    description: pressDescription(control),
  }
}

/**
 * Says whether a name is one of a control that takes something away.
 *
 * @param name - The control's words.
 * @returns Whether it removes, deletes, trashes, discards, clears, erases or archives.
 */
function isDestructiveName(name: string): boolean {
  return /\b(?:remove|delete|trash|discard|clear|erase|archive)\b/iu.test(name)
}

/**
 * Tells whether a point lies inside a box.
 *
 * @param box - The box, in px from the window's corner.
 * @param pointLeftPx - Px from the window's left.
 * @param pointTopPx - Px from the window's top.
 * @returns Whether the box holds the point.
 */
function isInsideBox(
  box: DOMRect,
  pointLeftPx: number,
  pointTopPx: number,
): boolean {
  return (
    box.left <= pointLeftPx &&
    pointLeftPx <= box.right &&
    box.top <= pointTopPx &&
    pointTopPx <= box.bottom
  )
}

/**
 * Names the other control that takes something away and lies under the point of a press: the one a second press at the
 * same point would reach. The pressed control itself, and a part of it or a box that holds it, is no other.
 *
 * @param control - The control that was pressed, or none when it is gone.
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @returns A description of the other control, or none.
 */
function destructiveUnderPoint(
  control: Element | null,
  pointLeftPx: number,
  pointTopPx: number,
): string | null {
  const other =
    document
      .elementFromPoint(pointLeftPx, pointTopPx)
      ?.closest(controlSelector()) ?? null
  // Nothing that a press reaches lies there
  if (other === null) {
    return null
  }
  const isTheSame =
    control !== null && (control.contains(other) || other.contains(control))
  return !isTheSame && isDestructiveName(pressNameOf(other))
    ? pressDescription(other)
    : null
}

/**
 * Says where the pressed control stands now and whether the point of the press still lies inside it.
 *
 * @param control - The control that was pressed, or none when it is gone.
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @returns Its top in px from the window's top (0 when it is gone) and whether it holds the point.
 */
function placeOfPressed(
  control: Element | null,
  pointLeftPx: number,
  pointTopPx: number,
): { topPx: number; holdsPoint: boolean } {
  // A control that is gone holds nothing
  if (control === null) {
    return { topPx: 0, holdsPoint: false }
  }
  const box = control.getBoundingClientRect()
  return {
    topPx: box.top,
    holdsPoint: isInsideBox(box, pointLeftPx, pointTopPx),
  }
}

/**
 * Reads what a press did to the control pressed and to the point it was made at.
 *
 * @param index - The control's number.
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @returns Whether the page was replaced, where the control stands now, and the destructive control under the point.
 */
function readAfterPress(
  index: number,
  pointLeftPx: number,
  pointTopPx: number,
): Answered {
  // A press that loaded another document took the mark of the first with it
  if (!document.documentElement.hasAttribute('data-press-read-page')) {
    return {
      isNavigated: true,
      isGone: true,
      topPx: 0,
      holdsPoint: false,
      scrollTopPx: 0,
      destructiveUnder: null,
    }
  }
  const control = document.querySelector(`[data-press-read="${String(index)}"]`)
  return {
    isNavigated: false,
    isGone: control === null || !isShownForPress(control),
    ...placeOfPressed(control, pointLeftPx, pointTopPx),
    scrollTopPx: window.scrollY,
    destructiveUnder: destructiveUnderPoint(control, pointLeftPx, pointTopPx),
  }
}

/**
 * Says whether a pressed control has left for good: once the page's animations have ended (or 600ms are over) it is no
 * longer in the page or no longer drawn, as a control that its press closed or took away.
 *
 * @param index - The control's number.
 * @returns Whether it is gone.
 */
async function hasLeft(index: number): Promise<boolean> {
  await animationsEnd(600)
  const control = document.querySelector(`[data-press-read="${String(index)}"]`)
  return control === null || !isShownForPress(control)
}

/**
 * Says whether the focus has fallen to the page body: the document's focused element is the body, or nothing. A control
 * that took itself away with its press left the focus there unless it handed it on (`DESIGN.md`, "Focus never falls to
 * the page body").
 *
 * @returns Whether no control of the page holds the focus.
 */
function isFocusOnBody(): boolean {
  return (
    document.activeElement === null || document.activeElement === document.body
  )
}

/** Every function that a read needs in the page: {@link inPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  wordsOf,
  pressNameOf,
  pressDescription,
  isShownForPress,
  controlSelector,
  pressTargetOf,
  tagForPress,
  gateFieldsOf,
  frames,
  detailsHeights,
  animationsEnd,
  isTheControlAt,
  isInsideWindow,
  whyNotPressable,
  choiceOf,
  noteChoice,
  restoreChoice,
  prepareToPress,
  isDestructiveName,
  isInsideBox,
  destructiveUnderPoint,
  placeOfPressed,
  readAfterPress,
  hasLeft,
  isFocusOnBody,
]

/**
 * Runs one of the reads of this file in a page: the source of every function of the file goes to the page, and the
 * read is called there with its arguments.
 *
 * @param page - The browser's page, with a specimen on it.
 * @param read - One of the functions of this file that run in the page.
 * @param args - The read's arguments, which must be JSON.
 * @returns What the read returns in the page.
 *
 * @example
 * ```ts
 * await inPage<number>(page, tagForPress, ['links']) // => 3
 * ```
 */
async function inPage<Result>(
  page: Page,
  read: (...args: never[]) => unknown,
  args: readonly unknown[],
): Promise<Result> {
  const sources = PAGE_FUNCTIONS.map((fn) => fn.toString()).join('\n')
  return page.evaluate(
    `(() => {\n${sources}\nreturn ${read.name}(...${JSON.stringify(args)})\n})()`,
  )
}

/**
 * Marks the controls of a page that has just arrived, and types into the fields of a gate what they ask for, so that
 * the control that the gate keeps off (Delete, in a confirmation that asks for the project's name) is pressed on.
 *
 * @param page - The browser's page, with a specimen on it.
 * @param kind - The links or the controls.
 * @returns How many are marked.
 */
async function markPage(page: Page, kind: PressKind): Promise<number> {
  const count = await inPage<number>(page, tagForPress, [kind])
  // A pass of links types nothing
  if (kind === 'controls') {
    const gates = await inPage<{ index: number; text: string }[]>(
      page,
      gateFieldsOf,
      [],
    )
    // Each field of a gate takes the words it asks for
    for (const { index, text } of gates) {
      await page.locator(`[data-press-read="${String(index)}"]`).fill(text)
    }
  }
  return count
}

/**
 * Makes one press at a point, with the device the reader has: a finger needs a touch screen, which the window has when
 * the test asked for one.
 *
 * @param page - The browser's page.
 * @param mode - A mouse's click or a finger's tap.
 * @param leftPx - Where, in px from the window's left.
 * @param topPx - Where, in px from the window's top.
 */
async function pressAt(
  page: Page,
  mode: PressMode,
  leftPx: number,
  topPx: number,
): Promise<void> {
  // A finger taps, and a mouse clicks
  if (mode === 'finger') {
    await page.touchscreen.tap(leftPx, topPx)
    return
  }
  await page.mouse.click(leftPx, topPx)
}

/** How far a press moved the pressed control and the window. */
interface Moves {
  /** Whether the control is still in the page, drawn, and was not taken away by its press. */
  readonly stays: boolean
  /** How far the control's top moved, in px; 0 for a control that is gone. */
  readonly movedPx: number
  /** How far the window scrolled, in px. */
  readonly scrolledPx: number
}

/**
 * Measures how far a press moved the control and the window.
 *
 * @param prepared - The press as it was made.
 * @param answered - What the page was after {@link SETTLE_MS}.
 * @param hasLeft - Whether the control had gone, with the animations over, for a reason of its press.
 * @returns The moves.
 */
function movesOf(
  prepared: Extract<Prepared, { state: 'ready' }>,
  answered: Answered,
  hasLeft: boolean,
): Moves {
  // A control that took itself away leaves with its popup, which moves as it goes: it is no move of a control that stays
  const stays = !hasLeft && !answered.isGone
  return {
    stays,
    movedPx: stays ? Math.round(answered.topPx - prepared.topPx) : 0,
    scrolledPx: Math.round(answered.scrollTopPx - prepared.scrollTopPx),
  }
}

/**
 * Tells whether a press threw what it was made on from under the pointer.
 *
 * @param kind - A link to a place on the page, or a control.
 * @param moves - How far the press moved the control and the window.
 * @param holdsPoint - Whether the point of the press still lies inside the control.
 * @returns Whether the control moved too far, or left the pointer, or (for a control that is gone) the window scrolled too far.
 */
function isThrown(kind: PressKind, moves: Moves, holdsPoint: boolean): boolean {
  // A control that is gone leaves only the window to say it
  if (!moves.stays) {
    return Math.abs(moves.scrolledPx) > LARGEST_MOVE_PX
  }
  // A control that has moved more than a settling and no longer holds the point is no longer what the pointer is on
  const hasLeftThePointer =
    kind === 'controls' &&
    Math.abs(moves.movedPx) > LARGEST_SETTLING_MOVE_PX &&
    !holdsPoint
  return Math.abs(moves.movedPx) > LARGEST_MOVE_PX || hasLeftThePointer
}

/**
 * Says what a link or a control did when it was pressed, as lines of faults.
 *
 * @param kind - A link to a place on the page, or a control.
 * @param prepared - The press as it was made.
 * @param answered - What the page was after {@link SETTLE_MS}.
 * @param hasLeft - Whether the control had gone, with the animations over, for a reason of its press.
 * @param isFocusDropped - Whether the focus stood on the page body once the control had gone.
 * @returns A line for the move of what was pressed or the scroll of the window, one for a destructive control under the
 * point, one for a control that took itself away and left the focus on the page body; none for a press that kept all
 * three in place.
 */
function faultsOfPress(
  kind: PressKind,
  prepared: Extract<Prepared, { state: 'ready' }>,
  answered: Answered,
  hasLeft: boolean,
  isFocusDropped: boolean,
): string[] {
  const moves = movesOf(prepared, answered, hasLeft)
  const faults: string[] = []
  // A control that took itself away hands the focus on: to the control that opened the thing, or to what takes its place
  if (hasLeft && isFocusDropped) {
    faults.push(
      `pressing ${prepared.description} takes it away and leaves the focus on the page body`,
    )
  }
  // A press that threw what it was made on from under the pointer is named
  if (isThrown(kind, moves, answered.holdsPoint)) {
    faults.push(
      `${prepared.description} ${kind === 'links' ? 'leads inside the page and' : 'was pressed and'} moves ${String(moves.movedPx)}px (the window scrolled ${String(moves.scrolledPx)}px)`,
    )
  }
  // Another control that takes something away lies where the finger or the mouse is
  if (answered.destructiveUnder !== null) {
    faults.push(
      `pressing ${prepared.description} leaves ${answered.destructiveUnder} under the pointer`,
    )
  }
  return faults
}

/**
 * Presses one marked control: brings it to the middle of the window, makes the press, reads the page once it has had
 * {@link SETTLE_MS}, puts back a choice that the press changed ({@link restoreChoice}), and says what the press did.
 *
 * @param page - The browser's page.
 * @param kind - The links or the controls.
 * @param mode - A mouse or a finger.
 * @param index - The control's number.
 * @returns Why the control could not be pressed, or the faults of its press and whether the press loaded another
 * document.
 */
async function pressOne(
  page: Page,
  kind: PressKind,
  mode: PressMode,
  index: number,
): Promise<Outcome> {
  const prepared = await inPage<Prepared>(page, prepareToPress, [index])
  // A control that cannot be pressed now is not judged
  if (prepared.state === 'left') {
    return prepared
  }
  await pressAt(page, mode, prepared.pointLeftPx, prepared.pointTopPx)
  await page.waitForTimeout(SETTLE_MS)
  const answered = await inPage<Answered>(page, readAfterPress, [
    index,
    prepared.pointLeftPx,
    prepared.pointTopPx,
  ])
  // A press that loaded another document leaves nothing to read
  if (answered.isNavigated) {
    return { state: 'pressed', faults: [], isNavigated: true }
  }
  const hasGone = await inPage<boolean>(page, hasLeft, [index])
  // The focus is read once the control has gone and its animations are over, when a hand-over has had its time
  const isFocusDropped =
    hasGone && (await inPage<boolean>(page, isFocusOnBody, []))
  await inPage<undefined>(page, restoreChoice, [])
  return {
    state: 'pressed',
    faults: faultsOfPress(kind, prepared, answered, hasGone, isFocusDropped),
    isNavigated: false,
  }
}

/** What a pass of presses needs of the page it presses on. */
interface PassContext {
  /** The browser's page. */
  readonly page: Page
  /** The links or the controls. */
  readonly kind: PressKind
  /** A mouse or a finger. */
  readonly mode: PressMode
  /** Opens the page afresh and marks what is to be pressed. */
  readonly arrive: () => Promise<number>
}

/** What a pass of presses leaves to the next. */
interface Pass {
  /** The controls that could not be pressed on the page as it stood, and wait for a fresh load. */
  readonly waiting: number[]
  /** Whether the page is as it arrived. */
  readonly isFreshLoad: boolean
}

/**
 * Keeps a control that could not be pressed: on a page as it arrived it never can be, and on a page the presses before
 * have changed it waits for a fresh load.
 *
 * @param tally - The read, which names the controls that never can be pressed.
 * @param waiting - The controls that wait for a fresh load.
 * @param index - The control's number.
 * @param why - Why it could not be pressed.
 * @param isFreshLoad - Whether the page is as it arrived.
 */
function keepLeft(
  tally: PressRead,
  waiting: number[],
  index: number,
  why: string,
  isFreshLoad: boolean,
): void {
  // On a page as it arrived, a control that cannot be pressed never can be
  if (isFreshLoad) {
    tally.left.push(`control ${String(index)}: ${why}`)
    return
  }
  waiting.push(index)
}

/**
 * Presses the controls of a list one after the other, each on the page the presses before have left, and notes what each
 * press did in the tally.
 *
 * @param context - The page, what is pressed and how.
 * @param pending - The numbers of the controls to press, in the order they stand.
 * @param isFreshLoad - Whether the page is as it arrived.
 * @param tally - The read, which takes the faults and the counts.
 * @returns The controls that wait for a fresh load, and whether the page is as it arrived.
 */
async function pressPass(
  context: PassContext,
  pending: readonly number[],
  isFreshLoad: boolean,
  tally: PressRead,
): Promise<Pass> {
  const waiting: number[] = []
  let isFresh = isFreshLoad
  // One control after the other
  for (const index of pending) {
    const outcome = await pressOne(
      context.page,
      context.kind,
      context.mode,
      index,
    )
    // A control that cannot be pressed waits, unless the page is as it arrived
    if (outcome.state === 'left') {
      keepLeft(tally, waiting, index, outcome.why, isFresh)
      continue
    }
    tally.pressed += 1
    tally.faults.push(...outcome.faults)
    isFresh = outcome.isNavigated
    // The page is opened again for the controls that follow
    if (outcome.isNavigated) {
      await context.arrive()
    }
  }
  return { waiting, isFreshLoad: isFresh }
}

/**
 * Presses each shown link to a place on the page, or each shown control, of one page, in the order they stand, each
 * brought to the middle of the window first, and says what the presses did.
 *
 * The controls are pressed on one load of the page. One that an earlier press took away or covered (a dialog that
 * Cancel closed) waits and is pressed on a fresh load, and a press that loads another document is no fault: the page is
 * opened again and the presses go on with the next control. A control that cannot be pressed on the page as it arrives
 * is counted and left.
 *
 * @param page - The browser's page, in the window and with the touch screen the mode needs.
 * @param open - Opens the page, and waits until it is whole.
 * @param kind - The links or the controls.
 * @param mode - A mouse or a finger.
 * @returns The faults, one line each, how many presses were made, and the controls that could not be pressed.
 *
 * @example
 * ```ts
 * await readPresses(page, () => openSpecimen(page, '/specimens/list--resource-list-with-undo'), 'controls', 'mouse')
 * // => { faults: ['button "Remove A short history" was pressed and moves 365px (the window scrolled 365px)'], pressed: 6, left: [] }
 * ```
 */
export async function readPresses(
  page: Page,
  open: () => Promise<void>,
  kind: PressKind,
  mode: PressMode,
): Promise<PressRead> {
  const arrive = async (): Promise<number> => {
    await open()
    return markPage(page, kind)
  }
  const count = await arrive()
  const tally: PressRead = { faults: [], pressed: 0, left: [] }
  let pending = Array.from({ length: count }, (_, index) => index)
  let isFreshLoad = true
  // A pass presses what it can on one load; what an earlier press took away waits for a pass on a fresh load
  while (pending.length > 0) {
    const pass = await pressPass(
      { page, kind, mode, arrive },
      pending,
      isFreshLoad,
      tally,
    )
    pending = pass.waiting
    isFreshLoad = pass.isFreshLoad
    // The controls that waited are pressed on the page as it arrives
    if (pending.length > 0) {
      await arrive()
      isFreshLoad = true
    }
  }
  return tally
}
