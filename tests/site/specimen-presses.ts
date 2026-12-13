import type { Frame, Page } from '@playwright/test'

/**
 * The reads of what a press does to a specimen (`DESIGN.md`, "Specimens", the rules "A link that leads inside a specimen
 * does not scroll the page", "A press moves nothing under the pointer" and "Focus never falls to the page body").
 * {@link readPresses} presses each shown link to a place of the page, or each shown control (a check box or radio that
 * its label draws is pressed through that label), the way a reader does (a mouse at a laptop's width, a finger at a
 * phone's), in one of the states of {@link PressState}, and says which presses threw the thing pressed away from under the
 * pointer, left it or what lay under it off its place once the page rested, scrolled the window or the page around the
 * specimen, left another control that takes something away under the pointer, or took the control away with the focus
 * left on the page body.
 *
 * The reads that run in the browser are small function declarations that use nothing outside themselves but one
 * another: {@link inPage} sends the source of every one of them to the specimen's document and calls one there, as
 * `tests/site/specimen-fit.ts` does.
 */

/** How far a press may move a link, or the window, in px at the moment of the first read: a link that moves more has left the screen under the pointer. */
const LARGEST_MOVE_PX = 40

/**
 * How far a press may move a control that stays, in px at the moment of the first read, before the point of the press
 * must still lie inside it: a press sinks a button a pixel or two and a transition is a few px short of its end at that
 * moment, and a control that has moved more than this and no longer holds the point has left from under the pointer.
 */
const LARGEST_SETTLING_MOVE_PX = 8

/**
 * How far a press may leave what it was made on from its place once the page rests, in px: nothing (issue #657). A read
 * at {@link SETTLE_MS} saw a header that a closing panel above lifted 88px only part of the way, and the 20px that a
 * frame's held room gave back left the point inside the pressed block; the place at rest is the place a second press
 * meets. The pixel is the rounding of a box that a sub-pixel layout places.
 */
const LARGEST_RESTING_MOVE_PX = 1

/** How long the page has to answer a press before it is read the first time, in ms of the page's own clock ({@link armAnswer}). */
const SETTLE_MS = 100

/**
 * The most controls a press may bring that a walk presses in their turn: a press that writes new controls on every
 * press (a list that grows) would otherwise never end the walk. A walk of the specimens brought 18 at the most.
 */
const MOST_BROUGHT = 40

/** What a press is made with: a mouse at a laptop's width, a finger at a phone's. */
export type PressMode = 'mouse' | 'finger'

/** What a pass presses: the links to a place of the page, or the controls (buttons, summaries, fields). */
export type PressKind = 'links' | 'controls'

/**
 * The states of a specimen a press is made in (issue #657: the sweep pressed on arrival only, and the reviews found
 * presses that moved what was under the pointer once a choice had changed). A person operates a specimen at rest, after
 * a choice and in its entry's stage, which is where they look to learn what a thing is; the stage is read in
 * `specimen-press-states.ts`. The page scrolled to its end and the point of a press near the window's foot are not
 * held: reading them took every pull request's Chromium run past its 18 minutes, and no person looking for a name gains
 * from them.
 *
 * - `'arrival'`: each control in the middle of the window, on the choices the page arrived with (a choice that a press
 *   changes is put back before the next press, and, for a mouse, an overlay that a press opens is put away with
 *   Escape before a control it keeps from its press is pressed).
 * - `'in-turn'`: each control in the middle of the window, on the page the presses before it left: no choice is put back,
 *   a group of choices is walked there and back (each choice pressed after each of its neighbours, so that the
 *   controls after the group are pressed under its first choice too), and a control that a press brings (a Restore that
 *   the last removal shows) is pressed next.
 */
export type PressState = 'arrival' | 'in-turn'

/** How a state presses. */
interface StateRules {
  /** Whether a choice that a press changed is put back before the next press. */
  readonly putsChoicesBack: boolean
  /** Whether the presses walk the page in turn: each group of choices there and back, and what a press brings next. */
  readonly walks: boolean
}

/** How each state of {@link PressState} presses. */
const STATE_RULES: Readonly<Record<PressState, StateRules>> = {
  arrival: { putsChoicesBack: true, walks: false },
  'in-turn': { putsChoicesBack: false, walks: true },
}

/**
 * Which of the marked links or controls a pass presses: every one, only the links that lead to a place of the page that
 * a browser jumps to (not the specimen's own top, which the host calls off), or only the controls of these descriptions
 * (the ones whose press sent the focus elsewhere in a pass before).
 */
export type PressPick =
  | { readonly kind: 'every' }
  | { readonly kind: 'places' }
  | { readonly kind: 'described'; readonly descriptions: readonly string[] }

/**
 * Where the specimen's document is pressed: a page of its own, or the frame of an entry's stage inside a page. The
 * presses are made on the page; the reads run in the specimen's document.
 */
export interface PressSurface {
  /** The browser's page, which takes the mouse and the finger. */
  readonly page: Page
  /** The specimen's document as it stands now: the page's own, or the stage's frame (a fresh one after each opening). */
  readonly specimen: () => Frame
  /**
   * Where the specimen's window stands in the page's window, and at what scale: 0, 0 and 1 for a page of its own.
   *
   * @returns The left and the top of the specimen's window in the page's, in px, and its scale.
   */
  readonly windowPlace: () => Promise<WindowPlace>
  /**
   * Puts the page around the specimen back where it stood, after a scroll inside the specimen that a browser carries
   * out to the page around it (Chromium's `scrollIntoView` in a frame scrolls the page that frames it).
   *
   * @param scrollTopPx - Where the page around the specimen stood, in px.
   */
  readonly holdPageAround: (scrollTopPx: number) => Promise<void>
  /**
   * Tells whether a point of the page's window reaches the specimen: nothing of the page around it lies over it.
   *
   * @param point - The point, in px of the page's window.
   * @returns Whether a press there lands in the specimen.
   */
  readonly reaches: (point: {
    leftPx: number
    topPx: number
  }) => Promise<boolean>
}

/** Where a specimen's window stands in the page's window. */
export interface WindowPlace {
  /** Its left, in px from the page's window's left. */
  readonly leftPx: number
  /** Its top, in px from the page's window's top. */
  readonly topPx: number
  /** How large it is drawn: the stage scales a laptop's window. */
  readonly scale: number
  /** How far the page around it is scrolled, in px: 0 for a page of its own. */
  readonly pageScrollTopPx: number
}

/** What a read of a page's presses holds. */
interface PressRead {
  /** One line for each press that moved what was pressed, scrolled the window, or left a destructive control under the pointer. */
  readonly faults: string[]
  /** How many presses were made. */
  pressed: number
  /** One line for each shown control that could not be pressed on the page as it arrives (a layer lies over it). */
  readonly left: string[]
  /** The descriptions of the controls whose press sent the focus to another element: the ones a press near the foot may scroll. */
  readonly focusSenders: string[]
  /** How many of the marked links lead to a place that a browser jumps to ({@link leadsToAPlace}); 0 for controls. */
  placeLinks: number
}

/** What the page says of a control that it is about to be pressed. */
type Prepared =
  | {
      readonly state: 'ready'
      readonly pointLeftPx: number
      readonly pointTopPx: number
      readonly scrollTopPx: number
      readonly description: string
    }
  | {
      readonly state: 'left'
      readonly why: string
      /** Whether what lies over the control is a layer over the whole window ({@link isWindowCoveredBy}). */
      readonly isWindowCovered: boolean
    }

/** Where the four edges of a box stand, in px from the window's corner. */
interface EdgesOf {
  readonly top: number
  readonly left: number
  readonly bottom: number
  readonly right: number
}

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

/** What lay under the point of a press, still drawn, and stands elsewhere once the page rests. */
interface MovedUnder {
  /** The element, described. */
  readonly description: string
  /** How far its top moved, in px. */
  readonly movedPx: number
}

/** What the page says of a press once its animations have ended. */
interface Rested {
  /** Whether the press loaded another document. */
  readonly isNavigated: boolean
  /** Whether the pressed element is gone or no longer drawn. */
  readonly isGone: boolean
  /** The top of the pressed element, in px from the window's top, or 0 when it is gone. */
  readonly topPx: number
  /** The left of the pressed element, in px from the window's left, or 0 when it is gone. */
  readonly leftPx: number
  /** The bottom of the pressed element, in px from the window's top, or 0 when it is gone. */
  readonly bottomPx: number
  /** The right of the pressed element, in px from the window's left, or 0 when it is gone. */
  readonly rightPx: number
  /** Whether the point of the press still lies inside the pressed element. */
  readonly holdsPoint: boolean
  /** What the pointer is on now, among what lay under it before the press, when it stands elsewhere ({@link movedUnderPoint}). */
  readonly movedUnder: MovedUnder | null
  /** Whether the focus stands on another element than the pressed one, and not on the page body. */
  readonly isFocusElsewhere: boolean
  /** How far the window is scrolled, in px. */
  readonly scrollTopPx: number
}

/** What one press left of the page. */
type Outcome =
  | Extract<Prepared, { state: 'left' }>
  | {
      readonly state: 'pressed'
      readonly faults: string[]
      readonly isNavigated: boolean
      /** The pressed control's description when its press sent the focus to another element. */
      readonly focusSender: string | null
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
 * Lists what a reader presses on the page now, in the order it stands: each shown link to a place of the page, or each
 * shown control, or the label that draws it ({@link pressTargetOf}). A link that says its scroll is the subject
 * (`data-scrolls-by-design` with its reason, on the link or the control itself; a mark on a box above it exempts
 * nothing) is left out, and so is a control that the browser disables: it takes no press.
 *
 * @param kind - The links to a place on the page, or the controls.
 * @returns The elements a press lands on, once each.
 */
function pressTargets(kind: PressKind): Element[] {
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
  return Array.from(found)
}

/**
 * Marks each shown link to a place of the page (or each shown control) with its number ({@link pressTargets}), so that
 * a press that takes one away or adds one leaves the others where they were counted.
 *
 * It marks the document too, so that a press that loads another one is told from one that does not.
 *
 * @param kind - The links to a place on the page, or the controls.
 * @returns How many are marked.
 */
function tagForPress(kind: PressKind): number {
  document.documentElement.setAttribute('data-press-read-page', '')
  const found = pressTargets(kind)
  // Each one carries its place in the list, which no press of another can change
  found.forEach((element, index) => {
    element.setAttribute('data-press-read', String(index))
  })
  document.documentElement.setAttribute(
    'data-press-read-next',
    String(found.length),
  )
  return found.length
}

/**
 * Marks what a press has brought: each link or control that is shown now and carries no number yet takes the next
 * number, so that a walk presses it in its turn (the Restore that the last removal of a list shows).
 *
 * @param kind - The links to a place on the page, or the controls.
 * @returns The numbers of the ones it marked, with their descriptions, in the order they stand.
 */
function markBrought(
  kind: PressKind,
): { index: number; description: string }[] {
  // The next number is one no element has ever had: a control that left takes its number with it, never to give it again
  let next = Number(
    document.documentElement.getAttribute('data-press-read-next') ?? '0',
  )
  const brought: { index: number; description: string }[] = []
  // Each shown one that no number names yet
  for (const element of pressTargets(kind)) {
    // A control counted before keeps its number
    if (element.hasAttribute('data-press-read')) {
      continue
    }
    element.setAttribute('data-press-read', String(next))
    brought.push({ index: next, description: pressDescription(element) })
    next += 1
  }
  document.documentElement.setAttribute('data-press-read-next', String(next))
  return brought
}

/**
 * Lists the descriptions of the marked controls ({@link pressDescription}), so that a walk presses a control that a
 * press swaps in for another of the same words once: Dismiss checklist and Show checklist take each other's place as new
 * elements, press after press.
 *
 * @returns The descriptions, in the order of the numbers.
 */
function markedDescriptions(): string[] {
  return Array.from(document.querySelectorAll('[data-press-read]'), (element) =>
    pressDescription(element),
  )
}

/**
 * Gives the radios of one name in a radio's form, each as a press reaches it: the radio, or the label that draws it.
 *
 * @param control - A marked control, or the label marked in place of its input.
 * @returns The group's members, or none for a control that is no named radio.
 */
function radioGroupOf(control: Element): Element[] {
  const input = control instanceof HTMLLabelElement ? control.control : control
  // Only a radio with a name stands in a group
  if (
    !(input instanceof HTMLInputElement) ||
    input.type !== 'radio' ||
    input.name === ''
  ) {
    return []
  }
  return Array.from(
    (input.form ?? document).querySelectorAll(
      `input[type="radio"][name="${CSS.escape(input.name)}"]`,
    ),
    (radio) =>
      !radio.hasAttribute('data-press-read') &&
      radio instanceof HTMLInputElement
        ? (radio.labels?.[0] ?? radio)
        : radio,
  )
}

/**
 * Gives the numbers of the marked controls that stand in one group of choices with a control: the radios of one name,
 * the `radio` roles of one `radiogroup`, or the tabs of one `tablist`, in the order they stand.
 *
 * @param control - A marked control, or the label marked in place of its input.
 * @returns The numbers of the group's marked members, or none for a control that stands in no group.
 */
function choiceGroupOf(control: Element): number[] | null {
  let members = radioGroupOf(control)
  // A radio role's group is its radio group, and a tab's is its tab list
  for (const [role, groupRole] of [
    ['radio', 'radiogroup'],
    ['tab', 'tablist'],
  ]) {
    const group = control.closest(`[role="${groupRole}"]`)
    // Only a control of that role in such a group
    if (control.matches(`[role="${role}"]`) && group !== null) {
      members = Array.from(group.querySelectorAll(`[role="${role}"]`))
    }
  }
  const numbers = members
    .map((member) => member.getAttribute('data-press-read'))
    .filter((number) => number !== null)
    .map(Number)
  return numbers.length > 1 ? numbers : null
}

/**
 * Orders the marked controls for a walk: as they stand, and at the last control of a group of choices back through the
 * group's other choices to its first ({@link choiceGroupOf}), so that each choice is pressed after each of its
 * neighbours (the tea shelf's Green after Black jumped 208px at the page's end; issue #656) and the controls after the
 * group are pressed under its first choice as well as its last (the CSS grid's Filter chips moved under one column, and
 * not under six; issue #578).
 *
 * @returns The numbers in the order the walk presses them.
 */
function walkOrder(): number[] {
  const marked = Array.from(document.querySelectorAll('[data-press-read]'))
    .map((element) => ({
      element,
      index: Number(element.getAttribute('data-press-read')),
    }))
    .toSorted((one, other) => one.index - other.index)
  const order: number[] = []
  // Each control in its turn, and the way back through a group at its last member
  for (const { element, index } of marked) {
    order.push(index)
    const group = choiceGroupOf(element)
    // The last member of a group turns the walk back through the group
    if (group !== null && group.at(-1) === index) {
      order.push(...group.slice(0, -1).toReversed())
    }
  }
  return order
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
 * Tells whether an animation can change what the reads before a press measure: where a box stands, what a point of the
 * window hits, whether a control is drawn, and where the focus is. A transition of a colour or a shadow changes none of
 * them: it only paints (the hover that lights a button, the look of the press before that fades back). Waited for, it
 * held each press of a mouse 150ms in {@link settleBefore} for the colours its hover set going: 22s of the 200s that the
 * press sweep's part of the tabbed table, the lightbox and the rule editor ran to in WebKit on CI (#868).
 *
 * Called by {@link animationsEnd} for each animation of the page, before a press only.
 *
 * @param animation - An animation of the page.
 * @returns Whether a read must wait for it: every animation but a transition of a colour or a shadow.
 */
function changesWhatIsRead(animation: Animation): boolean {
  // Only a transition names the one property it moves; an animation of keyframes may move anything
  if (!(animation instanceof CSSTransition)) {
    return true
  }
  return !/^(?:color|[a-z-]+-color|fill|stroke|box-shadow|text-shadow)$/u.test(
    animation.transitionProperty,
  )
}

/**
 * Waits until the animations of the page that end by themselves have ended, or until `limit` milliseconds are over, so
 * that the next press is made on a page at rest: a dialog that the press before closed has left, and a box that was
 * sliding has stopped. Also waits for any `<details>` whose `::details-content` grid track is still folding, since
 * Chromium's `document.getAnimations()` does not list transitions on UA shadow pseudo-elements. An animation that a
 * scroll drives (`animation-timeline: view()` or `scroll()`) runs for as long as its box can scroll and never ends on a
 * clock (`DESIGN.md`, "Focus and motion"), so it is left out, as `arrival-settled.ts` leaves it out: waited for, it held
 * every press of the four specimens that run one to the limit, twice (issue #709). Before a press, a transition of a
 * colour or a shadow changes nothing the reads measure ({@link changesWhatIsRead}), so it is left out too; after a press
 * the read waits for every animation of the press, its colours too, so that the page is read at rest where it was
 * always read (`DESIGN.md`: "once a press's animations are over").
 *
 * @param limit - The longest to wait, in ms.
 * @param waitsForPaint - Whether a transition of a colour or a shadow is waited for: after a press, not before one.
 * @returns Nothing, when the animations have ended or the time is over.
 */
async function animationsEnd(
  limit: number,
  waitsForPaint: boolean,
): Promise<void> {
  const deadline = performance.now() + limit
  const ending = document
    .getAnimations()
    // An animation that repeats for ever, that a scroll drives (its timeline has a source), or that only paints before a press, is never waited for
    .filter(
      (animation) =>
        animation.effect?.getComputedTiming().endTime !== Infinity &&
        !(animation.timeline && 'source' in animation.timeline) &&
        (waitsForPaint || changesWhatIsRead(animation)),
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
 * Tells whether what lies over a control is a layer over the whole window: the element at the point of the press, or a
 * box around it that does not hold the control, covers the window from corner to corner (the backdrop of a modal menu or
 * dialog). Such a layer lies over every control the window can be scrolled to, so {@link pressPass}, when Escape does
 * not put it away ({@link putOverlayAway}), leaves the rest of a pass to a fresh load at once: a table whose every row opens a modal menu took one check of four calls for each control under
 * the menu's backdrop, a quarter of its 100s in WebKit on CI, and the part of five pages that held it ran past its 200s
 * (#850).
 *
 * Called by {@link prepareToPress} when a press would not reach the control.
 *
 * @param hit - What the page answers at the point of the press.
 * @param control - The control that the press is meant for.
 * @returns Whether a layer that does not hold the control covers the whole window.
 */
function isWindowCoveredBy(hit: Element, control: Element): boolean {
  // Out from what lies over the control, to the first box that holds it
  for (let box: Element | null = hit; box !== null; box = box.parentElement) {
    // A box that holds the control is no layer over it
    if (box.contains(control)) {
      return false
    }
    const edges = box.getBoundingClientRect()
    // A box over the whole window lies over every place a control can be brought to
    if (
      edges.left <= 0 &&
      edges.top <= 0 &&
      edges.right >= window.innerWidth &&
      edges.bottom >= window.innerHeight
    ) {
      return true
    }
  }
  return false
}

/**
 * Tells whether the specimen's document holds the focus and one of its overlays is open, by the marks the stage's frame
 * reads to let Escape close it rather than leave the specimen (`specimens/frame-bridge.ts`: `data-specimen-overlay`
 * with `data-open`, or a popover that Escape closes). Such an overlay is put away with Escape, as a reader closes what
 * is open, where the press read would otherwise load the page afresh for each control after it (#868).
 *
 * Called by {@link putOverlayAway} when the next control cannot be pressed.
 *
 * @returns Whether an Escape now reaches the specimen and closes an overlay of it.
 */
function holdsOpenOverlay(): boolean {
  return (
    document.hasFocus() &&
    document.querySelector(
      '[data-specimen-overlay][data-open], :popover-open:not([popover="manual"])',
    ) !== null
  )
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
 * Finds the box that scrolls a control up and down: the nearest box around it that can scroll that way, or the
 * document's own scrolling.
 *
 * @param control - The control.
 * @returns The scroller.
 */
function scrollerOf(control: Element): Element {
  let box = control.parentElement
  // Out from the control, box by box, to the first that scrolls up and down
  while (box !== null && box !== document.body) {
    const { overflowY } = getComputedStyle(box)
    // A box whose content is taller than it and that lets it scroll
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      box.scrollHeight > box.clientHeight
    ) {
      return box
    }
    box = box.parentElement
  }
  return document.scrollingElement ?? document.documentElement
}

/**
 * Notes each element that lies under the point of a press, with its place, so that {@link movedUnderPoint} can say
 * once the page rests whether what a reader's pointer was on moved: the docked bar that a press closes leaves the
 * page under the pointer, and that page must not have moved (the cookie bar's answer line pushed the shop 18px down;
 * issue #657). The document's root is among them, so that a scroll of the window is seen. A layer pinned to the window
 * (`fixed` or `sticky`: the bar itself, a raised keyboard that settles back into the page) is left out: it is no page.
 *
 * @param pointLeftPx - Where the press is made, in px from the window's left.
 * @param pointTopPx - Where the press is made, in px from the window's top.
 */
function noteUnderPoint(pointLeftPx: number, pointTopPx: number): void {
  // Each element under the point, from the top of the paint down
  for (const element of document.elementsFromPoint(pointLeftPx, pointTopPx)) {
    const { position } = getComputedStyle(element)
    // A layer pinned to the window (a docked bar, a raised keyboard) is no part of the page that a pointer rests on
    if (position === 'fixed' || position === 'sticky') {
      continue
    }
    const box = element.getBoundingClientRect()
    element.setAttribute(
      'data-press-under',
      `${box.left},${box.top},${box.right},${box.bottom}`,
    )
  }
}

/**
 * Finds what the pointer of a press is on now, among what lay under it before the press ({@link noteUnderPoint}): the
 * topmost element under the point that was there before, which must stand where it stood. A part that a press brings
 * over the point (the sidebar that Show sidebar brings back, a button that takes the pressed one's place) is what the
 * pointer is on, and the read goes down to the first element under it that was there before. It takes the notes away.
 *
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @returns That element and how far it moved, or none when it stands where it stood.
 */
function movedUnderPoint(
  pointLeftPx: number,
  pointTopPx: number,
): { description: string; movedPx: number } | null {
  const before = document
    .elementsFromPoint(pointLeftPx, pointTopPx)
    .find((element) => element.hasAttribute('data-press-under'))
  let moved: { description: string; movedPx: number } | null = null
  // The element the pointer is on that lay there before, if any, must not have moved
  if (before !== undefined) {
    const [left = 0, top = 0, right = 0, bottom = 0] = (
      before.getAttribute('data-press-under') ?? ''
    )
      .split(',')
      .map(Number)
    const box = before.getBoundingClientRect()
    // The move both edges share, as a box that grows from one edge has moved nothing
    const shared = (startMove: number, endMove: number): number =>
      Math.sign(startMove) === Math.sign(endMove)
        ? Math.sign(startMove) *
          Math.min(Math.abs(startMove), Math.abs(endMove))
        : 0
    const downPx = shared(box.top - top, box.bottom - bottom)
    const sidewaysPx = shared(box.left - left, box.right - right)
    const movedPx =
      Math.abs(downPx) >= Math.abs(sidewaysPx) ? downPx : sidewaysPx
    moved =
      Math.abs(movedPx) > 1
        ? {
            description: pressDescription(before),
            movedPx: Math.round(movedPx),
          }
        : null
  }
  // The notes go, so that the next press starts afresh
  for (const element of document.querySelectorAll('[data-press-under]')) {
    element.removeAttribute('data-press-under')
  }
  return moved
}

/**
 * Brings a marked control to the middle of the window, and says where to press. A choice that the press will change is noted when the state puts it back ({@link noteChoice}), and what lies under the
 * point is noted ({@link noteUnderPoint}).
 *
 * It says why not when the control cannot be pressed now: an earlier press took it away, it lies under a layer, or it
 * lies outside the window although it has been brought there (a scroller that cannot take it there).
 *
 * @param index - The control's number, from {@link tagForPress}.
 * @param putsChoiceBack - Whether the state puts the choice back after the press.
 * @returns The point to press with the control's top and left and the window's scroll, or why it is left.
 */
async function prepareToPress(
  index: number,
  putsChoiceBack: boolean,
): Promise<Prepared> {
  await animationsEnd(600, false)
  const control = document.querySelector(`[data-press-read="${String(index)}"]`)
  // A press before took it out of the page, or out of sight
  if (control === null || !isShownForPress(control)) {
    return {
      state: 'left',
      why: 'it is gone or no longer drawn',
      isWindowCovered: false,
    }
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
    const hit = document.elementFromPoint(pointLeftPx, pointTopPx)
    return {
      state: 'left',
      why,
      isWindowCovered: hit !== null && isWindowCoveredBy(hit, control),
    }
  }
  // Only a state that puts the choice back notes it
  if (putsChoiceBack) {
    noteChoice(control)
  }
  return {
    state: 'ready',
    pointLeftPx,
    pointTopPx,
    scrollTopPx: window.scrollY,
    description: pressDescription(control),
  }
}

/**
 * Notes whether the pressed control holds the focus through its press: it holds it as the press begins, or the press
 * gives it the focus (the control a label draws counts for the label). A control that its press takes away can drop only
 * a focus that it held (`DESIGN.md`, "Focus never falls to the page body"): Chromium and Firefox give a pressed button
 * the focus, and Safari gives none, so in WebKit the Fitts target and the feed's new items banner went with the focus
 * standing on the page body before the press as after it, where no person meets a focus that fell (#850). The mark is
 * `data-press-held-focus` on the document's root, which {@link hasFocusFallen} reads.
 *
 * Called by {@link settleBefore} just before each press.
 *
 * @param index - The control's number.
 */
function noteFocusOfPress(index: number): void {
  const pressed = document.querySelector(`[data-press-read="${String(index)}"]`)
  const control =
    pressed instanceof HTMLLabelElement ? pressed.control : pressed
  const isPressed = (target: EventTarget | null): boolean =>
    target !== null && (target === pressed || target === control)
  const previous: unknown = Reflect.get(window, 'pressFocusWatch')
  // The watch of the press before this one ends
  if (previous instanceof AbortController) {
    previous.abort()
  }
  const watch = new AbortController()
  Reflect.set(window, 'pressFocusWatch', watch)
  document.documentElement.toggleAttribute(
    'data-press-held-focus',
    isPressed(document.activeElement),
  )
  document.addEventListener(
    'focusin',
    (event) => {
      // The press gave the pressed control the focus
      if (isPressed(event.target)) {
        document.documentElement.setAttribute('data-press-held-focus', '')
      }
    },
    { capture: true, signal: watch.signal },
  )
}

/**
 * Says whether a press dropped the focus to the page body: the focus stands on the body now, and the pressed control held
 * it through its press ({@link noteFocusOfPress}).
 *
 * @returns Whether a focus that the pressed control held fell to the page body.
 */
function hasFocusFallen(): boolean {
  return (
    isFocusOnBody() &&
    document.documentElement.hasAttribute('data-press-held-focus')
  )
}

/**
 * Reads where a control stands just before its press, with the pointer already on it (a mouse's hover has lifted it, as
 * it does for a reader whose pointer comes to rest there; the colours a hover lights are not waited for, since they
 * move nothing: {@link changesWhatIsRead}), notes what lies under the point ({@link noteUnderPoint}), whether what the
 * point hits is not drawn already ({@link isFadedUnderPoint}, read by {@link untilTakenOut}) and whether the control
 * holds the focus ({@link noteFocusOfPress}), and arms the first read of the press on the page's own clock
 * ({@link armAnswer}).
 *
 * @param index - The control's number.
 * @param pointLeftPx - Where the press will be made, in px from the window's left.
 * @param pointTopPx - Where the press will be made, in px from the window's top.
 * @param settleMs - How long after the press the first read is made, in ms ({@link SETTLE_MS}).
 * @returns The control's box, in px from the window's corner.
 */
async function settleBefore(
  index: number,
  pointLeftPx: number,
  pointTopPx: number,
  settleMs: number,
): Promise<EdgesOf> {
  await animationsEnd(600, false)
  noteUnderPoint(pointLeftPx, pointTopPx)
  // What the point hits before the press and is not drawn (a check box at no opacity over its chip) is no layer the press faded
  document.documentElement.toggleAttribute(
    'data-press-faded-before',
    isFadedUnderPoint(pointLeftPx, pointTopPx),
  )
  noteFocusOfPress(index)
  armAnswer(index, pointLeftPx, pointTopPx, settleMs)
  const box =
    document
      .querySelector(`[data-press-read="${String(index)}"]`)
      ?.getBoundingClientRect() ?? new DOMRect()
  return { top: box.top, left: box.left, bottom: box.bottom, right: box.right }
}

/**
 * Says whether a name is one of a control that takes something away.
 *
 * @param name - The control's words.
 * @returns Whether it removes, deletes, trashes, discards, clears, erases or archives; a word after "from" names a place.
 */
function isDestructiveName(name: string): boolean {
  // A word that names where a thing comes from ("Send the note from Archive", "Restore from trash") takes nothing away
  return /\b(?<!from )(?:remove|delete|trash|discard|clear|erase|archive)\b/iu.test(
    name,
  )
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
 * @returns Its edges in px from the window's corner (0 when it is gone) and whether it holds the point.
 */
function placeOfPressed(
  control: Element | null,
  pointLeftPx: number,
  pointTopPx: number,
): {
  topPx: number
  leftPx: number
  bottomPx: number
  rightPx: number
  holdsPoint: boolean
} {
  // A control that is gone holds nothing
  if (control === null) {
    return { topPx: 0, leftPx: 0, bottomPx: 0, rightPx: 0, holdsPoint: false }
  }
  const box = control.getBoundingClientRect()
  return {
    topPx: box.top,
    leftPx: box.left,
    bottomPx: box.bottom,
    rightPx: box.right,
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
 * Arms the first read of a press on the page's own clock: {@link SETTLE_MS} after the pointer lets go, the page keeps
 * what {@link readAfterPress} says. The test process waits as long on its own clock and then takes what the page kept
 * ({@link answerAfterPress}), so that a test process that a loaded machine holds up still reads the moment the rule
 * names: on this Mac the confirm modal's Delete was read after its 200ms close had ended, and the read named the row's
 * Delete that the dialog had covered at 100ms (#874).
 *
 * Called by {@link settleBefore} just before each press.
 *
 * @param index - The control's number.
 * @param pointLeftPx - Where the press will be made, in px from the window's left.
 * @param pointTopPx - Where the press will be made, in px from the window's top.
 * @param settleMs - How long after the press the page reads itself, in ms.
 */
function armAnswer(
  index: number,
  pointLeftPx: number,
  pointTopPx: number,
  settleMs: number,
): void {
  const previous: unknown = Reflect.get(window, 'pressAnswerWatch')
  // The watch of the press before this one ends, and what it kept goes
  if (previous instanceof AbortController) {
    previous.abort()
  }
  Reflect.deleteProperty(window, 'pressAnswer')
  const watch = new AbortController()
  Reflect.set(window, 'pressAnswerWatch', watch)
  const answerLater = (): void => {
    watch.abort()
    window.setTimeout(() => {
      Reflect.set(
        window,
        'pressAnswer',
        readAfterPress(index, pointLeftPx, pointTopPx),
      )
    }, settleMs)
  }
  // The first of the ways a pointer lets go starts the clock: a mouse's, a finger's
  for (const type of ['pointerup', 'mouseup', 'touchend']) {
    window.addEventListener(type, answerLater, {
      capture: true,
      once: true,
      signal: watch.signal,
    })
  }
}

/**
 * Gives the first read of a press: what the page kept on its own clock ({@link armAnswer}), or, when the page has not
 * kept one (it never saw the pointer let go, or its clock has not come round yet), what it says now.
 *
 * @param index - The control's number.
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @returns What the page said {@link SETTLE_MS} after the press.
 */
function answerAfterPress(
  index: number,
  pointLeftPx: number,
  pointTopPx: number,
): Answered {
  const kept: unknown = Reflect.get(window, 'pressAnswer')
  Reflect.deleteProperty(window, 'pressAnswer')
  // A read kept on the page's clock is the one the rule names; a document the press replaced kept none
  return isAnswered(kept)
    ? kept
    : readAfterPress(index, pointLeftPx, pointTopPx)
}

/**
 * Tells whether a value that a page kept is a first read of a press ({@link armAnswer}).
 *
 * Called by {@link answerAfterPress}, which reads it from the window, where it has no type.
 *
 * @param value - What the window holds.
 * @returns Whether it is a read that {@link readAfterPress} made.
 */
function isAnswered(value: unknown): value is Answered {
  return (
    typeof value === 'object' &&
    value !== null &&
    'isNavigated' in value &&
    'destructiveUnder' in value
  )
}

/**
 * Tells whether what the point of a press hits has faded to nothing: it, or a box around it, has an opacity of 0, and it
 * still takes the pointer. A layer that a press is taking away stands so between the end of its leaving and its removal:
 * Base UI takes a closed dialog out in the frame that finishes its closing transitions, and between their end and that
 * frame `document.getAnimations()` lists none of them. What the point hits may be the pressed button or, where the card
 * moved further than half the button's height, the card around it (the name and phrase dialog's row of Cancel and Delete
 * project, 22px down).
 *
 * Called by {@link untilTakenOut}.
 *
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @returns Whether a press at the point would reach something that is not drawn.
 */
function isFadedUnderPoint(pointLeftPx: number, pointTopPx: number): boolean {
  const hit = document.elementFromPoint(pointLeftPx, pointTopPx)
  return hit !== null && !hit.checkVisibility({ checkOpacity: true })
}

/**
 * Tells whether a press is still taking a layer out of the page: the point hits a layer that the press faded to nothing
 * ({@link isFadedUnderPoint}; one that stood faded before the press is no sign), or the pressed control lies in a part
 * that carries Base UI's `data-ending-style`, which Base UI takes off only when it takes the part out. A drawer leaves by
 * a slide, drawn whole off the window: its Close, read after the 150ms slide and before Base UI took the drawer out, was
 * named 360px to the side (#984).
 *
 * Called by {@link untilTakenOut}.
 *
 * @param pressed - The control that was pressed, or none when it was gone before the read.
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @param wasFadedBefore - Whether the point hit something not drawn before the press already.
 * @returns Whether the page has yet to take out what the press is taking away.
 */
function isBeingTakenOut(
  pressed: Element | null,
  pointLeftPx: number,
  pointTopPx: number,
  wasFadedBefore: boolean,
): boolean {
  return (
    (!wasFadedBefore && isFadedUnderPoint(pointLeftPx, pointTopPx)) ||
    isInEndingPart(pressed)
  )
}

/**
 * Tells whether a control stands in the page inside a part that carries Base UI's `data-ending-style`: a part on its way
 * out, which Base UI takes out of the page once its leaving has ended. A control that Base UI took out already keeps its
 * detached part's mark, so it must still be in the page.
 *
 * Called by {@link isBeingTakenOut}.
 *
 * @param control - The control that was pressed, or none.
 * @returns Whether the control is in a part on its way out.
 */
function isInEndingPart(control: Element | null): boolean {
  return (
    control !== null &&
    control.isConnected &&
    control.closest('[data-ending-style]') !== null
  )
}

/**
 * Waits, a frame at a time, until the page takes out a layer that a press is taking away ({@link isBeingTakenOut}), or
 * until `restBy`. A read at rest that came after a dialog's 200ms close had ended and before the frame in which Base UI
 * takes the dialog out found no animation to wait for, read the dialog in its ending style (opacity 0, 12px down) and
 * named its own button as moved under the pointer (#902); a drawer's slide left its Close 360px to the side (#984). A
 * layer that the page never takes out is read once `restBy` has come, and its move is named. Where the point hit
 * something not drawn before the press already ({@link settleBefore} notes it: a radio at no opacity over the chip that
 * draws it, on the chroma ladder), that is no layer the press faded: it reached its bound on 22 of 1,636 presses so.
 *
 * Called by {@link readRested} once the press's animations have ended.
 *
 * @param pressed - The control that was pressed, or none when it was gone before the read.
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @param restBy - The time of `performance.now()` after which the read waits no longer.
 * @returns Nothing, once the page has taken the layer out or the time is over.
 */
async function untilTakenOut(
  pressed: Element | null,
  pointLeftPx: number,
  pointTopPx: number,
  restBy: number,
): Promise<void> {
  const wasFadedBefore = document.documentElement.hasAttribute(
    'data-press-faded-before',
  )
  // Each frame is the page's chance to take out what the press is taking away
  while (
    isBeingTakenOut(pressed, pointLeftPx, pointTopPx, wasFadedBefore) &&
    performance.now() < restBy
  ) {
    await frames(1)
  }
}

/**
 * Waits, a frame at a time, while a focus that the pressed control held stands on the page body ({@link hasFocusFallen})
 * and the control has left ({@link isTakenAway}), or until `restBy`: a document may hand the focus on in a later task. A
 * static specimen's document gives it to the next control a frame after the press, once the press's animations have
 * ended (`passFocusFromGoneControls` of `specimens/press-focus.ts`), and the token field's Remove, read before that frame
 * on a loaded runner, was named for a focus on the body (#984). A focus that nobody hands on is read once `restBy` has
 * come, and named.
 *
 * Called by {@link readRested} once the page has taken out what the press took away.
 *
 * @param pressed - The control that was pressed, or none when it was gone before the read.
 * @param restBy - The time of `performance.now()` after which the read waits no longer.
 * @returns Nothing, once the focus stands on a control or the time is over.
 */
async function untilFocusHandedOn(
  pressed: Element | null,
  restBy: number,
): Promise<void> {
  // Each frame is the document's chance to hand the focus on from a control that left
  while (
    hasFocusFallen() &&
    isTakenAway(pressed) &&
    performance.now() < restBy
  ) {
    await frames(1)
  }
}

/**
 * Tells whether a control has left the page or is no longer drawn: the controls whose press the read of a fallen focus
 * judges ({@link focusFaultsOf} names a fallen focus for those alone).
 *
 * Called by {@link untilFocusHandedOn}.
 *
 * @param control - The control that was pressed, or none when it was gone before the read.
 * @returns Whether a press can no longer land on it.
 */
function isTakenAway(control: Element | null): boolean {
  return control === null || !isShownForPress(control)
}

/**
 * Reads the page once the press has let go of the control's active look, its animations have ended, and a layer that it
 * faded out under the point has been taken out ({@link untilTakenOut}), or 600ms are over: whether the control has left
 * for good (no longer in the page or no longer drawn, as a control that its press closed or took away), where it rests,
 * what that lay under the point moved ({@link movedUnderPoint}), and whether the focus went to another element.
 *
 * @param index - The control's number.
 * @param pointLeftPx - Where the press was made, in px from the window's left.
 * @param pointTopPx - Where the press was made, in px from the window's top.
 * @returns The page at rest.
 */
async function readRested(
  index: number,
  pointLeftPx: number,
  pointTopPx: number,
): Promise<Rested> {
  const pressed = document.querySelector(`[data-press-read="${String(index)}"]`)
  const letGoBy = performance.now() + 500
  // A finger's press holds the control's active look a moment after the tap: the read waits until the press lets go
  while (pressed?.matches(':active') === true && performance.now() < letGoBy) {
    await frames(1)
  }
  const restBy = performance.now() + 600
  await animationsEnd(600, true)
  await untilTakenOut(pressed, pointLeftPx, pointTopPx, restBy)
  await untilFocusHandedOn(pressed, restBy)
  // A press that loaded another document took the mark of the first with it
  if (!document.documentElement.hasAttribute('data-press-read-page')) {
    return {
      isNavigated: true,
      isGone: true,
      topPx: 0,
      leftPx: 0,
      bottomPx: 0,
      rightPx: 0,
      holdsPoint: false,
      movedUnder: null,
      isFocusElsewhere: false,
      scrollTopPx: 0,
    }
  }
  const control = document.querySelector(`[data-press-read="${String(index)}"]`)
  const isGone = control === null || !isShownForPress(control)
  const focused = document.activeElement
  return {
    isNavigated: false,
    isGone,
    ...placeOfPressed(isGone ? null : control, pointLeftPx, pointTopPx),
    movedUnder: movedUnderPoint(pointLeftPx, pointTopPx),
    isFocusElsewhere:
      focused !== null && focused !== document.body && focused !== control,
    scrollTopPx: window.scrollY,
  }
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

/**
 * Tells whether a marked link leads to a place of the page that a browser jumps to: an element of its fragment that is
 * not the specimen's own top (the document, its body, or the `main` that holds the link), which the specimen host calls
 * off (`specimens/fragment-links.ts`). Only such a link can scroll a page that frames the specimen.
 *
 * @param index - The link's number.
 * @returns Whether its press is a jump to a place.
 */
function leadsToAPlace(index: number): boolean {
  const link = document.querySelector(`[data-press-read="${String(index)}"]`)
  const fragment = link?.getAttribute('href')?.slice(1) ?? ''
  const place =
    document.getElementById(fragment) ??
    document.getElementById(decodeURIComponent(fragment))
  return (
    link !== null &&
    place !== null &&
    place !== document.body &&
    !(place.localName === 'main' && place.contains(link))
  )
}

/**
 * Gives the numbers of the marked controls whose description is one of a list.
 *
 * @param descriptions - The descriptions ({@link pressDescription}).
 * @returns The numbers, in the order the controls stand.
 */
function describedAs(descriptions: readonly string[]): number[] {
  const wanted = new Set(descriptions)
  return Array.from(document.querySelectorAll('[data-press-read]'))
    .filter((element) => wanted.has(pressDescription(element)))
    .map((element) => Number(element.getAttribute('data-press-read')))
}

/** Every function that a read needs in the page: {@link inPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  wordsOf,
  pressNameOf,
  pressDescription,
  isShownForPress,
  controlSelector,
  pressTargetOf,
  pressTargets,
  tagForPress,
  markBrought,
  markedDescriptions,
  radioGroupOf,
  choiceGroupOf,
  walkOrder,
  gateFieldsOf,
  frames,
  detailsHeights,
  changesWhatIsRead,
  animationsEnd,
  isTheControlAt,
  isInsideWindow,
  whyNotPressable,
  isWindowCoveredBy,
  holdsOpenOverlay,
  choiceOf,
  noteChoice,
  restoreChoice,
  scrollerOf,
  noteUnderPoint,
  movedUnderPoint,
  prepareToPress,
  settleBefore,
  isDestructiveName,
  isInsideBox,
  destructiveUnderPoint,
  placeOfPressed,
  readAfterPress,
  armAnswer,
  answerAfterPress,
  isAnswered,
  isFadedUnderPoint,
  isBeingTakenOut,
  isInEndingPart,
  untilTakenOut,
  untilFocusHandedOn,
  isTakenAway,
  readRested,
  isFocusOnBody,
  noteFocusOfPress,
  hasFocusFallen,
  leadsToAPlace,
  describedAs,
]

/** The name under which a document keeps the reads once {@link inPage} has sent them, so that a call sends only its arguments. */
const READS_GLOBAL = '__specimenPressReads'

/** What a document answers when it holds no reads yet. */
const READS_MISSING = 'the specimen press reads are not in this document'

/** The source that defines every read of {@link PAGE_FUNCTIONS} in a document and keeps them under {@link READS_GLOBAL}. */
const READS_SOURCE = `(() => {\n${PAGE_FUNCTIONS.map((fn) => fn.toString()).join('\n')}\nglobalThis.${READS_GLOBAL} = { ${PAGE_FUNCTIONS.map((fn) => fn.name).join(', ')} }\n})()`

/**
 * Runs one of the reads of this file in a specimen's document. The source of every function of the file goes to the
 * document once, and stays there until the document is replaced; each call then sends the read's name and its
 * arguments only (a press makes six calls, and the source is some 40 kB).
 *
 * @param document - The page, or the frame, with a specimen in it.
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
  document: Page | Frame,
  read: (...args: never[]) => unknown,
  args: readonly unknown[],
): Promise<Result> {
  const call = `globalThis.${READS_GLOBAL}.${read.name}(...${JSON.stringify(args)})`
  const answer = await document.evaluate<Result | typeof READS_MISSING>(
    `globalThis.${READS_GLOBAL} === undefined ? '${READS_MISSING}' : ${call}`,
  )
  // A document that has not had the reads yet (a fresh load) takes them with this call
  return answer === READS_MISSING
    ? document.evaluate<Result>(`(${READS_SOURCE}, ${call})`)
    : answer
}

/**
 * Marks the controls of a page that has just arrived, and types into the fields of a gate what they ask for, so that
 * the control that the gate keeps off (Delete, in a confirmation that asks for the project's name) is pressed on.
 *
 * @param specimen - The specimen's document.
 * @param kind - The links or the controls.
 * @returns How many are marked.
 */
async function markPage(specimen: Frame, kind: PressKind): Promise<number> {
  const count = await inPage<number>(specimen, tagForPress, [kind])
  // A pass of links types nothing
  if (kind === 'controls') {
    const gates = await inPage<{ index: number; text: string }[]>(
      specimen,
      gateFieldsOf,
      [],
    )
    // Each field of a gate takes the words it asks for
    for (const { index, text } of gates) {
      await specimen.locator(`[data-press-read="${String(index)}"]`).fill(text)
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
 * @param before - Where the control stood just before the press.
 * @param answered - What the page was after {@link SETTLE_MS}.
 * @param hasLeft - Whether the control had gone, with the animations over, for a reason of its press.
 * @returns The moves.
 */
function movesOf(
  prepared: Extract<Prepared, { state: 'ready' }>,
  before: EdgesOf,
  answered: Answered,
  hasLeft: boolean,
): Moves {
  // A control that took itself away leaves with its popup, which moves as it goes: it is no move of a control that stays
  const stays = !hasLeft && !answered.isGone
  return {
    stays,
    movedPx: stays ? Math.round(answered.topPx - before.top) : 0,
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

/** What one press was and what the page said of it, at the first read and at rest. */
interface PressReading {
  /** A link to a place on the page, or a control. */
  readonly kind: PressKind
  /** The press as it was made. */
  readonly prepared: Extract<Prepared, { state: 'ready' }>
  /** Where the control stood just before the press, with the pointer on it. */
  readonly before: EdgesOf
  /** What the page was after {@link SETTLE_MS}. */
  readonly answered: Answered
  /** What the page was once its animations had ended. */
  readonly rested: Rested
  /** Whether a focus that the pressed control held stood on the page body once the control had gone, or a link had jumped. */
  readonly isFocusDropped: boolean
  /** How far the specimen's window moved in the page's window, in px: the page around a stage scrolled. */
  readonly windowMovedPx: number
  /** Whether the press was on a link that leads to a place of the page ({@link leadsToAPlace}). */
  readonly isPlaceLink: boolean
}

/**
 * Measures how far a box moved along one axis, apart from how it grew: the move its two edges share. A control that
 * scales round its middle as it takes the focus, or grows a second line below, has moved nothing; one whose two edges
 * both went down 20px has moved 20px.
 *
 * @param startBefore - Its top (or left) before, in px.
 * @param endBefore - Its bottom (or right) before, in px.
 * @param startAfter - Its top (or left) after, in px.
 * @param endAfter - Its bottom (or right) after, in px.
 * @returns The shared move, in px, signed; 0 when the edges went opposite ways.
 *
 * @example
 * ```ts
 * sharedMove(100, 144, 120, 164) // => 20
 * sharedMove(100, 144, 98, 146) // => 0
 * ```
 */
function sharedMove(
  startBefore: number,
  endBefore: number,
  startAfter: number,
  endAfter: number,
): number {
  const start = startAfter - startBefore
  const end = endAfter - endBefore
  // Edges that went opposite ways grew or shrank the box round a point that stayed
  if (Math.sign(start) !== Math.sign(end)) {
    return 0
  }
  return Math.sign(start) * Math.min(Math.abs(start), Math.abs(end))
}

/**
 * Says where a press left what it was made on once the page rested ({@link LARGEST_RESTING_MOVE_PX}): the control that
 * stays rests where it stood (up and down; to the side, it still holds the point), a control that took itself away
 * leaves what lay under it where it was, and the page around a stage stays.
 *
 * @param reading - The press and the page's answers.
 * @returns A line for each place left, none for a press that kept them all.
 */
function restingFaultsOf(reading: PressReading): string[] {
  const { kind, prepared, rested, windowMovedPx } = reading
  const faults: string[] = []
  const scrolledPx = Math.round(rested.scrollTopPx - prepared.scrollTopPx)
  const pressed = `${prepared.description} ${kind === 'links' ? 'leads inside the page and' : 'was pressed and'}`
  // The page around the specimen holds still: a press inside a stage scrolls nothing outside it
  if (Math.abs(windowMovedPx) > LARGEST_RESTING_MOVE_PX) {
    faults.push(
      `pressing ${prepared.description} scrolls the page around the specimen ${String(Math.round(windowMovedPx))}px`,
    )
  }
  // A control that took itself away leaves what lay under the pointer where it was
  if (rested.isGone) {
    // Only something under the point that moved is named
    if (rested.movedUnder !== null) {
      faults.push(
        `pressing ${prepared.description} takes it away and moves ${rested.movedUnder.description} under the pointer by ${String(rested.movedUnder.movedPx)}px`,
      )
    }
    return faults
  }
  const { before } = reading
  const movedPx = sharedMove(
    before.top,
    before.bottom,
    rested.topPx,
    rested.bottomPx,
  )
  const sidewaysPx = sharedMove(
    before.left,
    before.right,
    rested.leftPx,
    rested.rightPx,
  )
  // A control that stays rests where it stood, up and down, and holds the point if it moved to the side
  if (Math.abs(movedPx) > LARGEST_RESTING_MOVE_PX) {
    faults.push(
      `${pressed} rests ${String(Math.round(movedPx))}px from where it stood (the window scrolled ${String(scrolledPx)}px)`,
    )
  } else if (
    Math.abs(sidewaysPx) > LARGEST_RESTING_MOVE_PX &&
    !rested.holdsPoint
  ) {
    faults.push(
      `${pressed} rests ${String(Math.round(sidewaysPx))}px to the side, off the pointer`,
    )
  }
  return faults
}

/**
 * Says where a press left the focus when it fell to the page body: a control that took itself away hands the focus on
 * (to the control that opened the thing, or to what takes its place), and a link to a place of the page that stays keeps
 * it, which a browser's jump to the place gives to the body. Only a focus that the pressed control or link held can
 * fall ({@link noteFocusOfPress}): Safari on a Mac gives a clicked link no focus, as it gives a clicked button none, so
 * the docs layout's outline links left the focus on the body where it stood before the click, and no person met a focus
 * that fell (#874).
 *
 * @param reading - The press and the page's answers.
 * @returns A line for each focus that fell, none for a press that left the focus on a control.
 */
function focusFaultsOf(reading: PressReading): string[] {
  const { prepared, rested, isFocusDropped, isPlaceLink } = reading
  const name = prepared.description
  return [
    ...(rested.isGone && isFocusDropped
      ? [`pressing ${name} takes it away and leaves the focus on the page body`]
      : []),
    ...(!rested.isGone && isPlaceLink && isFocusDropped
      ? [
          `pressing ${name} leads to a place of the page and leaves the focus on the page body`,
        ]
      : []),
  ]
}

/**
 * Says what a link or a control did when it was pressed, as lines of faults.
 *
 * @param reading - The press and the page's answers.
 * @returns A line for the move of what was pressed or the scroll of the window at the first read, lines for what did
 * not rest where it stood ({@link restingFaultsOf}), one for a destructive control under the point, one for a control
 * that took itself away and left the focus on the page body; none for a press that kept all of them in place.
 */
function faultsOfPress(reading: PressReading): string[] {
  const { kind, prepared, answered, rested } = reading
  const moves = movesOf(prepared, reading.before, answered, rested.isGone)
  const faults = focusFaultsOf(reading)
  const resting = restingFaultsOf(reading)
  // A press that threw what it was made on from under the pointer is named, once: at rest if it is still away
  if (resting.length === 0 && isThrown(kind, moves, answered.holdsPoint)) {
    faults.push(
      `${prepared.description} ${kind === 'links' ? 'leads inside the page and' : 'was pressed and'} moves ${String(moves.movedPx)}px (the window scrolled ${String(moves.scrolledPx)}px)`,
    )
  }
  faults.push(...resting)
  // Another control that takes something away lies where the finger or the mouse is
  if (answered.destructiveUnder !== null) {
    faults.push(
      `pressing ${prepared.description} leaves ${answered.destructiveUnder} under the pointer`,
    )
  }
  return faults
}

/** What a pass of presses needs of the page it presses on. */
interface PassContext {
  /** Where the specimen is pressed. */
  readonly surface: PressSurface
  /** The links or the controls. */
  readonly kind: PressKind
  /** A mouse or a finger. */
  readonly mode: PressMode
  /** How the state presses. */
  readonly rules: StateRules
  /** Opens the page afresh and marks what is to be pressed. */
  readonly arrive: () => Promise<number>
}

/**
 * Reads the page once a press has had {@link SETTLE_MS}, as the page kept it on its own clock ({@link answerAfterPress}),
 * and again once it rests.
 *
 * @param surface - Where the specimen is pressed.
 * @param specimen - The specimen's document.
 * @param index - The control's number.
 * @param prepared - The press as it was made.
 * @returns The two reads, or none when the press loaded another document by either.
 */
async function readsAfterPress(
  surface: PressSurface,
  specimen: Frame,
  index: number,
  prepared: Extract<Prepared, { state: 'ready' }>,
): Promise<{ answered: Answered; rested: Rested } | null> {
  const point = [index, prepared.pointLeftPx, prepared.pointTopPx]
  await surface.page.waitForTimeout(SETTLE_MS)
  const answered = await inPage<Answered>(specimen, answerAfterPress, point)
  // A press that loaded another document leaves nothing to read
  if (answered.isNavigated) {
    return null
  }
  const rested = await inPage<Rested>(specimen, readRested, point)
  return rested.isNavigated ? null : { answered, rested }
}

/**
 * Reads whether a press dropped the focus to the page body, and puts back the choice it changed when the state does:
 * the last two steps of a press, once the page rests.
 *
 * Called by {@link pressOne} once the press has been read at rest.
 *
 * @param context - The surface, what is pressed and how.
 * @param specimen - The specimen's document.
 * @param mayDropFocus - Whether the press could drop a focus: the control has gone, or it is a link that jumped.
 * @returns Whether a focus that the pressed control held stands on the page body ({@link hasFocusFallen}).
 */
async function focusAndChoiceAfter(
  context: PassContext,
  specimen: Frame,
  mayDropFocus: boolean,
): Promise<boolean> {
  // The focus is read once the control has gone, or a link has jumped, and the animations are over: a hand-over has had its time
  const isFocusDropped =
    mayDropFocus && (await inPage<boolean>(specimen, hasFocusFallen, []))
  // Only a state that puts the choice back clicks it back
  if (context.rules.putsChoicesBack) {
    await inPage<undefined>(specimen, restoreChoice, [])
  }
  return isFocusDropped
}

/**
 * Presses one marked control: brings it to where the state presses it, makes the press, reads the page once it has had
 * {@link SETTLE_MS} and once it rests, puts back a choice that the press changed when the state does
 * ({@link restoreChoice}), and says what the press did.
 *
 * @param context - The surface, what is pressed and how.
 * @param index - The control's number.
 * @returns Why the control could not be pressed, or the faults of its press, whether the press loaded another document,
 * and whether it sent the focus elsewhere.
 */
async function pressOne(context: PassContext, index: number): Promise<Outcome> {
  const { surface, kind, mode, rules } = context
  const specimen = surface.specimen()
  const around = await surface.windowPlace()
  const prepared = await inPage<Prepared>(specimen, prepareToPress, [
    index,
    rules.putsChoicesBack,
  ])
  await surface.holdPageAround(around.pageScrollTopPx)
  // A control that cannot be pressed now is not judged
  if (prepared.state === 'left') {
    return prepared
  }
  const place = await surface.windowPlace()
  const point = {
    leftPx: place.leftPx + prepared.pointLeftPx * place.scale,
    topPx: place.topPx + prepared.pointTopPx * place.scale,
  }
  // A point that the page around the specimen covers is no press on the specimen
  if (!(await surface.reaches(point))) {
    return {
      state: 'left',
      why: 'the page around the specimen lies over it',
      isWindowCovered: false,
    }
  }
  const isPlaceLink =
    kind === 'links' &&
    (await inPage<boolean>(specimen, leadsToAPlace, [index]))
  // A mouse comes to rest on the control before it presses, as a reader's does, so that a hover's lift is no move
  if (mode === 'mouse') {
    await surface.page.mouse.move(point.leftPx, point.topPx)
  }
  const before = await inPage<EdgesOf>(specimen, settleBefore, [
    index,
    prepared.pointLeftPx,
    prepared.pointTopPx,
    SETTLE_MS,
  ])
  await pressAt(surface.page, mode, point.leftPx, point.topPx)
  const read = await readsAfterPress(surface, specimen, index, prepared)
  // A press that loaded another document leaves nothing to read
  if (read === null) {
    return {
      state: 'pressed',
      faults: [],
      isNavigated: true,
      focusSender: null,
    }
  }
  const { answered, rested } = read
  const restedPlace = await surface.windowPlace()
  const isFocusDropped = await focusAndChoiceAfter(
    context,
    specimen,
    rested.isGone || isPlaceLink,
  )
  return {
    state: 'pressed',
    faults: faultsOfPress({
      kind,
      prepared,
      before,
      answered,
      rested,
      isFocusDropped,
      windowMovedPx: restedPlace.topPx - place.topPx,
      isPlaceLink,
    }),
    isNavigated: false,
    focusSender: rested.isFocusElsewhere ? prepared.description : null,
  }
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
 * Notes what one press did in the tally.
 *
 * @param tally - The read.
 * @param outcome - What the press did.
 */
function tallyPress(
  tally: PressRead,
  outcome: Extract<Outcome, { state: 'pressed' }>,
): void {
  tally.pressed += 1
  tally.faults.push(...outcome.faults)
  // A press that sent the focus elsewhere is one a press near the foot may scroll
  if (outcome.focusSender !== null) {
    tally.focusSenders.push(outcome.focusSender)
  }
}

/**
 * Puts away an overlay of the specimen that a press opened, which lies over the next control or holds it out of reach,
 * with Escape, as a reader with a mouse and a keyboard closes what is open and as a choice is put back, so that the
 * controls after it are pressed on the same load: a fresh load for each of the tabbed table's row menus, the rule
 * editor's lists and the lightbox's viewer (an entry page and its stage for each in the stage) took half of the 200s of
 * the mouse's part that holds them in WebKit on CI (#868); with Escape it took 107s on Linux (diag run 48973600242).
 * Only an overlay that the specimen marks as open is put away ({@link holdsOpenOverlay}): the stage's frame lets that
 * Escape close it rather than leave the specimen. A finger has no Escape key, so its read loads the page afresh: put
 * away by Escape, its presses reached phone layouts that no reader with a finger reaches that way, and three of them
 * moved in WebKit on Linux (the rule editor, the property filter and the list with Undo).
 *
 * Called by {@link pressPass} when the next control cannot be pressed on a page that a press changed.
 *
 * @param context - The page, what is pressed and how.
 * @returns Whether an Escape went to an open overlay; the control is then tried again.
 */
async function putOverlayAway(context: PassContext): Promise<boolean> {
  // A reader with a finger has no Escape key: the page is loaded afresh for them
  if (context.mode === 'finger') {
    return false
  }
  const isOpen = await inPage<boolean>(
    context.surface.specimen(),
    holdsOpenOverlay,
    [],
  )
  // A layer that no open overlay of the specimen stands for waits for a fresh load
  if (!isOpen) {
    return false
  }
  await context.surface.page.keyboard.press('Escape')
  return true
}

/**
 * Presses the controls of a list one after the other, each on the page the presses before have left with their choices
 * put back, and notes what each press did in the tally. A control that cannot be pressed on a page that a press changed
 * is tried again once Escape has put away the specimen's open overlay ({@link putOverlayAway}): a modal one lies over
 * it, or holds it out of reach (`inert`, `aria-hidden`). When no overlay is open, or the control still cannot be
 * pressed, it waits for a fresh load, and a layer over the whole window sends every control after it there too
 * ({@link isWindowCoveredBy}).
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
  for (const [place, index] of pending.entries()) {
    let outcome = await pressOne(context, index)
    // An overlay that a press opened and that keeps the control from its press is put away, and the control is tried again
    if (
      outcome.state === 'left' &&
      !isFresh &&
      (await putOverlayAway(context))
    ) {
      outcome = await pressOne(context, index)
    }
    // A control that cannot be pressed waits, unless the page is as it arrived
    if (outcome.state === 'left') {
      keepLeft(tally, waiting, index, outcome.why, isFresh)
      // A layer over the whole window that a press brought lies over the rest too: they all wait for a fresh load
      if (!isFresh && outcome.isWindowCovered) {
        waiting.push(...pending.slice(place + 1))
        break
      }
      continue
    }
    tallyPress(tally, outcome)
    isFresh = outcome.isNavigated
    // The page is opened again for the controls that follow
    if (outcome.isNavigated) {
      await context.arrive()
    }
  }
  return { waiting, isFreshLoad: isFresh }
}

/**
 * Walks the page: presses the controls in the order of {@link walkOrder}, each on the page the presses before it left,
 * and right after a press the controls it brought ({@link markBrought}), each of those once by its words. A control that cannot be pressed in its turn is
 * passed by: the walk's state is what it is, and a fresh load would not bring it back.
 *
 * @param context - The page, what is pressed and how.
 * @param tally - The read, which takes the faults and the counts.
 */
async function walkPass(context: PassContext, tally: PressRead): Promise<void> {
  const order = await inPage<number[]>(
    context.surface.specimen(),
    walkOrder,
    [],
  )
  const pending = [...order]
  let brought = 0
  const seen = new Set(
    await inPage<string[]>(context.surface.specimen(), markedDescriptions, []),
  )
  // One control after the other, what a press brings first
  for (
    let index = pending.shift();
    index !== undefined;
    index = pending.shift()
  ) {
    const outcome = await pressOne(context, index)
    // A control that the walk cannot reach now is passed by
    if (outcome.state === 'left') {
      continue
    }
    tallyPress(tally, outcome)
    // The page is opened again for the controls that follow, and a press that loaded no other page may bring controls
    if (outcome.isNavigated) {
      await context.arrive()
    } else if (brought < MOST_BROUGHT) {
      const fresh = await inPage<{ index: number; description: string }[]>(
        context.surface.specimen(),
        markBrought,
        [context.kind],
      ).then((marked) =>
        marked.filter(({ description }) => !seen.has(description)),
      )
      // Each control a press brings is pressed once, whatever element stands for it next time
      for (const { description } of fresh) {
        seen.add(description)
      }
      brought += fresh.length
      pending.unshift(...fresh.map(({ index }) => index))
    }
  }
}

/**
 * Leaves in a list of marked numbers only the ones a pick takes ({@link PressPick}).
 *
 * @param specimen - The specimen's document, marked.
 * @param count - How many are marked.
 * @param pick - Which to press.
 * @returns The numbers to press, in the order they stand.
 */
async function pickedOf(
  specimen: Frame,
  count: number,
  pick: PressPick,
): Promise<number[]> {
  const every = Array.from({ length: count }, (_, index) => index)
  // Every marked one
  if (pick.kind === 'every') {
    return every
  }
  // The ones of the descriptions asked for
  if (pick.kind === 'described') {
    return inPage<number[]>(specimen, describedAs, [pick.descriptions])
  }
  const places: number[] = []
  // The links whose press is a jump to a place
  for (const index of every) {
    // A link to the specimen's own top is called off by the host and jumps nowhere
    if (await inPage<boolean>(specimen, leadsToAPlace, [index])) {
      places.push(index)
    }
  }
  return places
}

/**
 * Presses each shown link to a place on the page, or each shown control, of one specimen, in one of the states of
 * {@link PressState}, and says what the presses did.
 *
 * In a state that puts the choices back, the controls are pressed on one load of the page, each brought to its place
 * first. One that an earlier press took away or covered (a dialog that Cancel closed) waits and is pressed on a fresh
 * load, and a press that loads another document is no fault: the page is opened again and the presses go on with the
 * next control. A control that cannot be pressed on the page as it arrives is counted and left. A state that walks
 * presses on one load in the order of {@link walkOrder}.
 *
 * @param surface - Where the specimen is pressed: a page of its own, or an entry's stage.
 * @param open - Opens the page, and waits until it is whole.
 * @param kind - The links or the controls.
 * @param mode - A mouse or a finger.
 * @param state - The state the presses are made in.
 * @param pick - Which of the marked links or controls are pressed.
 * @returns The faults, one line each, how many presses were made, the controls that could not be pressed, the
 * controls whose press sent the focus elsewhere, how many links lead to a place, and whether the page has an end.
 *
 * @example
 * ```ts
 * await readPresses(pageSurface(page), () => openSpecimen(page, '/specimens/list--resource-list-with-undo'), 'controls', 'mouse', 'arrival', { kind: 'every' })
 * // => { faults: ['button "Remove A short history" was pressed and moves 365px (the window scrolled 365px)'], pressed: 6, left: [], focusSenders: [], placeLinks: 0 }
 * ```
 */
export async function readPresses(
  surface: PressSurface,
  open: () => Promise<void>,
  kind: PressKind,
  mode: PressMode,
  state: PressState,
  pick: PressPick,
): Promise<PressRead> {
  const arrive = async (): Promise<number> => {
    await open()
    return markPage(surface.specimen(), kind)
  }
  const count = await arrive()
  const tally: PressRead = {
    faults: [],
    pressed: 0,
    left: [],
    focusSenders: [],
    placeLinks:
      kind === 'links'
        ? (await pickedOf(surface.specimen(), count, { kind: 'places' })).length
        : 0,
  }
  const rules = STATE_RULES[state]
  const context: PassContext = { surface, kind, mode, rules, arrive }
  // A state that walks presses in its own order on the one load
  if (rules.walks) {
    await walkPass(context, tally)
    return tally
  }
  let pending = await pickedOf(surface.specimen(), count, pick)
  let isFreshLoad = true
  // A pass presses what it can on one load; what an earlier press took away waits for a pass on a fresh load
  while (pending.length > 0) {
    const pass = await pressPass(context, pending, isFreshLoad, tally)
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

/**
 * The surface of a specimen page of its own: the page is the specimen's document, its window is the specimen's, and no
 * page lies around it.
 *
 * @param page - The browser's page, which shows the specimen page.
 * @returns The surface.
 *
 * @example
 * ```ts
 * await readPresses(pageSurface(page), open, 'controls', 'mouse', 'arrival', { kind: 'every' })
 * ```
 */
export function pageSurface(page: Page): PressSurface {
  return {
    page,
    specimen: () => page.mainFrame(),
    windowPlace: async () => {
      await Promise.resolve()
      return { leftPx: 0, topPx: 0, scale: 1, pageScrollTopPx: 0 }
    },
    holdPageAround: async (): Promise<void> => {
      await Promise.resolve()
    },
    reaches: async () => {
      await Promise.resolve()
      return true
    },
  }
}
