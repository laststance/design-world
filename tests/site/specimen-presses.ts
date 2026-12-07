import type { Page } from '@playwright/test'

/**
 * The reads of what a press does to a specimen page (`DESIGN.md`, "Specimens", the rules "A link that leads inside a
 * specimen does not scroll the page" and "A press moves nothing under the pointer"). {@link readPresses} presses each
 * shown link to a place of the page, or each shown control, the way a reader does (a mouse at a laptop's width, a finger
 * at a phone's), and says which presses threw the thing pressed away from under the pointer, scrolled the window, or
 * left another control that takes something away under the pointer.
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
  readonly pressed: number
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
 * Marks each shown link to a place of the page (or each shown control) with its number, so that a press that takes one
 * away or adds one leaves the others where they were counted. A link that says its scroll is the subject
 * (`data-scrolls-by-design` with its reason, on the link or on a box above it) is left out, and so is a control that
 * the browser disables: it takes no press.
 *
 * It marks the document too, so that a press that loads another one is told from one that does not.
 *
 * @param kind - The links to a place on the page, or the controls.
 * @returns How many are marked.
 */
function tagForPress(kind: PressKind): number {
  document.documentElement.setAttribute('data-press-read-page', '')
  const found = Array.from(
    document.querySelectorAll(
      kind === 'links' ? 'a[href^="#"]' : controlSelector(),
    ),
  ).filter(
    (element) =>
      isShownForPress(element) &&
      !element.matches(':disabled') &&
      element.closest(
        '[data-scrolls-by-design]:not([data-scrolls-by-design=""])',
      ) === null,
  )
  // Each one carries its place in the list, which no press of another can change
  found.forEach((element, index) => {
    element.setAttribute('data-press-read', String(index))
  })
  return found.length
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
 * Waits until the animations of the page that end by themselves have ended, or until `limit` milliseconds are over, so
 * that the next press is made on a page at rest: a dialog that the press before closed has left, and a box that was
 * sliding has stopped.
 *
 * @param limit - The longest to wait, in ms.
 * @returns Nothing, when the animations have ended or the time is over.
 */
async function animationsEnd(limit: number): Promise<void> {
  const ending = document
    .getAnimations()
    // An animation that repeats for ever is never waited for
    .filter(
      (animation) => animation.effect?.getComputedTiming().endTime !== Infinity,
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
 * Scrolls a marked control to the middle of the window, as a reader brings a control to hand, and says where to press.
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
  const hit = document.elementFromPoint(pointLeftPx, pointTopPx)
  // A point outside the window cannot be pressed, and a layer over the control takes the press
  if (
    pointLeftPx < 0 ||
    pointTopPx < 0 ||
    pointLeftPx > window.innerWidth ||
    pointTopPx > window.innerHeight ||
    !isTheControlAt(hit, control)
  ) {
    return {
      state: 'left',
      why:
        hit === null
          ? 'it lies outside the window'
          : `${pressDescription(hit)} lies over it`,
    }
  }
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
  const box = control?.getBoundingClientRect()
  const other = document
    .elementFromPoint(pointLeftPx, pointTopPx)
    ?.closest(controlSelector())
  // Another control is one that is neither the control pressed nor a part of it
  const isOther =
    other !== null &&
    other !== undefined &&
    (control === null || (!control.contains(other) && !other.contains(control)))
  return {
    isNavigated: false,
    isGone: control === null || !isShownForPress(control),
    topPx: box?.top ?? 0,
    holdsPoint:
      box !== undefined &&
      box.left <= pointLeftPx &&
      pointLeftPx <= box.right &&
      box.top <= pointTopPx &&
      pointTopPx <= box.bottom,
    scrollTopPx: window.scrollY,
    destructiveUnder:
      isOther && isDestructiveName(pressNameOf(other))
        ? pressDescription(other)
        : null,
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

/** Every function that a read needs in the page: {@link inPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  wordsOf,
  pressNameOf,
  pressDescription,
  isShownForPress,
  controlSelector,
  tagForPress,
  gateFieldsOf,
  frames,
  animationsEnd,
  isTheControlAt,
  prepareToPress,
  isDestructiveName,
  readAfterPress,
  hasLeft,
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

/**
 * Says what a link or a control did when it was pressed, as lines of faults.
 *
 * @param kind - A link to a place on the page, or a control.
 * @param prepared - The press as it was made.
 * @param answered - What the page was after {@link SETTLE_MS}.
 * @param hasLeft - Whether the control had gone, with the animations over, for a reason of its press.
 * @returns A line for the move of what was pressed or the scroll of the window, one for a destructive control under the
 * point; none for a press that kept both in place.
 */
function faultsOfPress(
  kind: PressKind,
  prepared: Extract<Prepared, { state: 'ready' }>,
  answered: Answered,
  hasLeft: boolean,
): string[] {
  const faults: string[] = []
  // A control that took itself away leaves with its popup, which moves as it goes: it is no move of a control that stays
  const stays = !hasLeft && !answered.isGone
  const movedPx = stays ? Math.round(answered.topPx - prepared.topPx) : 0
  const scrolledPx = Math.round(answered.scrollTopPx - prepared.scrollTopPx)
  // A control that has moved more than a settling and no longer holds the point is no longer what the pointer is on
  const hasLeftThePointer =
    kind === 'controls' &&
    Math.abs(movedPx) > LARGEST_SETTLING_MOVE_PX &&
    !answered.holdsPoint
  // A control that stays says it by its own place, whatever scrolled; one that is gone leaves only the window to say it
  const hasThrown = stays
    ? Math.abs(movedPx) > LARGEST_MOVE_PX || hasLeftThePointer
    : Math.abs(scrolledPx) > LARGEST_MOVE_PX
  // A press that threw what it was made on from under the pointer is named
  if (hasThrown) {
    faults.push(
      `${prepared.description} ${kind === 'links' ? 'leads inside the page and' : 'was pressed and'} moves ${String(movedPx)}px (the window scrolled ${String(scrolledPx)}px)`,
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
 * {@link SETTLE_MS}, and says what the press did.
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
  return {
    state: 'pressed',
    faults: faultsOfPress(kind, prepared, answered, hasGone),
    isNavigated: false,
  }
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
  const faults: string[] = []
  const left: string[] = []
  let pressed = 0
  let pending = Array.from({ length: count }, (_, index) => index)
  let isFreshLoad = true
  // A pass presses what it can on one load; what an earlier press took away waits for a pass on a fresh load
  while (pending.length > 0) {
    const waiting: number[] = []
    // One control after the other, each on the page the presses before have left
    for (const index of pending) {
      const outcome = await pressOne(page, kind, mode, index)
      // A control that cannot be pressed waits, unless the page is as it arrived: then it never can be
      if (outcome.state === 'left') {
        // On a page as it arrived, a control that cannot be pressed never can be
        if (isFreshLoad) {
          left.push(`control ${String(index)}: ${outcome.why}`)
        } else {
          waiting.push(index)
        }
        continue
      }
      pressed += 1
      faults.push(...outcome.faults)
      isFreshLoad = outcome.isNavigated
      // The page is opened again for the controls that follow
      if (outcome.isNavigated) {
        await arrive()
      }
    }
    pending = waiting
    // The controls that waited are pressed on the page as it arrives
    if (pending.length > 0) {
      await arrive()
      isFreshLoad = true
    }
  }
  return { faults, pressed, left }
}
