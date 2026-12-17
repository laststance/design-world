import { revealKeyboardFocus } from './focus-reveal.ts'
import { handFocus } from './shared/hand-focus.ts'

/** What a press reaches and the focus can stand on: a button, a field, a summary. A label stands for its control. */
const PRESSED_CONTROL = 'button, input, select, textarea, summary, label'

/** What the focus can be handed to: every element that the Tab key reaches, and a field a script focuses. */
const FOCUSABLE =
  'button, input:not([type="hidden"]), select, textarea, summary, a[href], [tabindex]:not([tabindex="-1"])'

/** What a reader types into, and what a press can empty: a field's own clear, or a form's reset, takes away its words. */
const TYPED_FIELD = 'input, textarea'

/** How long a control that leaves with a transition (a toast that fades) is waited for before the focus is judged, in ms. */
const LONGEST_LEAVING_MS = 1000

/** A press as the rule reads it: what the reader pressed, and the control that press acts on. */
interface Press {
  /** What the press landed on: a button, a field or a summary, or the label that draws a check box. */
  readonly pressed: HTMLElement
  /** The control the press acts on: the pressed control itself, or the check box of a pressed label. */
  readonly control: HTMLElement
}

/**
 * Reads a press: what it landed on (the button, field or summary pressed, or a label) and the control it acts on (the
 * check box that a pressed label draws: a static specimen's chip, cross or row, an input at no opacity inside the label
 * or named by its `for`).
 *
 * @param target - What the press landed on.
 * @returns The press, or none for a press on something that is no control (a link belongs to the fragment rule).
 */
function pressOf(target: EventTarget | null): Press | null {
  const pressed =
    target instanceof Element ? target.closest(PRESSED_CONTROL) : null
  // A label is pressed for the control it draws
  const control =
    pressed instanceof HTMLLabelElement ? pressed.control : pressed
  return pressed instanceof HTMLElement && control instanceof HTMLElement
    ? { pressed, control }
    : null
}

/**
 * Tells whether an element still stands where a reader can reach it: in the page, drawn (no `display: none` or
 * `visibility: hidden` on it or above it), in no `inert` part, and not disabled. Opacity does not count: a check box that
 * a static specimen hides at no opacity inside its label is drawn by that label and takes the focus.
 *
 * @param element - The element.
 * @returns Whether the focus can stand on it.
 */
function isReachable(element: Element): boolean {
  return (
    element.isConnected &&
    element.checkVisibility({ checkVisibilityCSS: true }) &&
    element.closest('[inert]') === null &&
    !element.matches(':disabled')
  )
}

/**
 * Tells whether the focus has fallen out of the page's controls: it stands on the page body, on nothing, or on an
 * element that is no longer drawn (the check box of a tag that its press removed), where no key reaches it.
 *
 * @param focused - The document's focused element.
 * @returns Whether the focus has nowhere to stand.
 */
function isFocusLost(focused: Element | null): boolean {
  return (
    focused === null ||
    focused === focused.ownerDocument.body ||
    !isReachable(focused)
  )
}

/**
 * Waits until the press has done what it does: one frame for the styles of the new state, then the end of the
 * transitions and animations that run on the pressed control or on what holds it (a toast that fades out), for
 * {@link LONGEST_LEAVING_MS} at most. An animation that repeats for ever is never waited for.
 *
 * @param pressed - What the press landed on: the control, or the label that draws it.
 * @param root - The specimen's block, the last box that is asked.
 * @returns Nothing, once the control has had its time to leave.
 */
async function pressSettled(pressed: Element, root: Element): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
  })
  const leaving: Promise<unknown>[] = []
  // The animations of the control and of each box around it, up to the specimen's block
  for (
    let box: Element | null = pressed;
    box !== null && root.contains(box);
    box = box.parentElement
  ) {
    // Each one that ends by itself is waited for; a cancelled one has ended too
    for (const animation of box.getAnimations()) {
      // An animation that repeats for ever never ends
      if (animation.effect?.getComputedTiming().endTime !== Infinity) {
        leaving.push(animation.finished.catch(() => undefined))
      }
    }
  }
  let limit: ReturnType<typeof setTimeout> | undefined
  await Promise.race([
    Promise.all(leaving),
    new Promise((resolve) => {
      limit = setTimeout(resolve, LONGEST_LEAVING_MS)
    }),
  ])
  clearTimeout(limit)
}

/**
 * Notes the fields of the specimen that hold words as a press begins, before the press does what it does, so that its
 * answer can tell which of them the press emptied.
 *
 * @param root - The specimen's block.
 * @returns The fields that hold words.
 */
function fieldsWithWords(
  root: Element,
): ReadonlySet<HTMLInputElement | HTMLTextAreaElement> {
  return new Set(
    Array.from(
      root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        TYPED_FIELD,
      ),
    ).filter((field) => field.value !== ''),
  )
}

/**
 * Finds the field that a press emptied and that still stands where a reader reaches it: the search field whose clear
 * control goes once the field is empty (`.field input:not(:placeholder-shown) ~ .clear`). The focus goes back to it, so
 * that the next words a reader types land where they cleared, as a clear control leaves the caret in its own field
 * (`DESIGN.md`, "Focus never falls to the page body": a Clear hands the focus to the field it cleared).
 *
 * @param filled - The fields that held words as the press began ({@link fieldsWithWords}).
 * @returns The first such field that is empty now, or none when the press emptied no field.
 */
function emptiedFieldOf(
  filled: ReadonlySet<HTMLInputElement | HTMLTextAreaElement>,
): HTMLElement | null {
  return (
    Array.from(filled).find(
      (field) => field.value === '' && isReachable(field),
    ) ?? null
  )
}

/**
 * Finds the control that the focus goes to once a pressed control has gone: the control whose press brought this one
 * (the section's row, when the detail's Back takes itself away), when it is back; else the next control after it in the
 * page's order that the focus can stand on (what takes its place, the next tag's cross, the field after the last token);
 * else the one before it.
 *
 * @param gone - The control that its press took away.
 * @param root - The specimen's block.
 * @param openerOf - For each control that a press brought and handed the focus, the control that the press took away.
 * @returns The control, or none when the specimen has no other control the focus can stand on.
 */
function successorOf(
  gone: HTMLElement,
  root: Element,
  openerOf: WeakMap<HTMLElement, HTMLElement>,
): HTMLElement | null {
  const opener = openerOf.get(gone)
  // The control that brought this one takes the focus back
  if (opener !== undefined && isReachable(opener)) {
    return opener
  }
  const controls = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
  const place = controls.indexOf(gone)
  // A control that is not in the specimen's block has no place to count from
  if (place === -1) {
    return null
  }
  return (
    controls.slice(place + 1).find(isReachable) ??
    controls.slice(0, place).reverse().find(isReachable) ??
    null
  )
}

/**
 * Gives a static specimen the rule "Focus never falls to the page body" (`DESIGN.md`): a press that takes away the
 * control it was made on, or the label it was made on, hands the focus to the label's check box where that still stands,
 * else to the field the press emptied (a search field's clear, which goes once its field is empty), else to the control
 * that takes its place, the next control of the page, or the control that brought the gone one. The
 * focus says whose it is ({@link handFocus}): the keyboard's ring, brought into the window, after a key, and none after a
 * press of a mouse or a finger, which Safari drew on every focus a script made (`pr632-dr-101`).
 *
 * It exists because a static specimen has no script, and its markup shows a state by a check box or a popover that its
 * style reads: a tag's cross removes the tag (`.rm:has(input:checked) { display: none }`), a row of a settings list
 * replaces the list with its detail, Send hides itself once sent. The browser then leaves the focus on the hidden check
 * box, or drops it to the page body, and a keyboard reader's next Tab starts again at the top; a browser that does not
 * focus a pressed button (Safari) had the focus on the page body all along (issue #614), and so it had after the alerts'
 * Close, a label that hides its alert and leaves the check box that brings it back (issue #628). A press that leaves
 * what it was made on where it was, or after which the focus stands on a control, moves nothing; a press inside a
 * popover belongs to the popover's rule ({@link returnFocusFromPopovers}), which gives the focus back to the popover's
 * button.
 *
 * Called by {@link staticSpecimen}'s component once its markup is on the page, with the block that holds it, and undone
 * when the component unmounts.
 *
 * @param root - The block that holds the specimen's markup.
 * @returns The function that takes the listeners away.
 *
 * @example
 * ```ts
 * const disconnect = passFocusFromGoneControls(document.querySelector('.static-specimen'))
 * ```
 */
export function passFocusFromGoneControls(root: HTMLElement): () => void {
  const openerOf = new WeakMap<HTMLElement, HTMLElement>()
  // The controls the focus could stand on as the latest press began, noted by its pointer or its key before the press
  // changed anything; none before the first such press (a click a script makes)
  let reachableAtStart: ReadonlySet<HTMLElement> | null = null
  // Monotonic sequence number so an earlier press settling late never steals focus from a newer press; a label's
  // click and the browser's synthetic click on its associated control share one control and therefore one sequence
  let pressSequence = 0
  let latestControl: HTMLElement | null = null
  const noteStart = (event: Event): void => {
    latestControl = null
    // A pointer press beginning on a control supersedes any earlier press still waiting on an exit transition
    if (event.type === 'pointerdown' && pressOf(event.target) !== null) {
      pressSequence += 1
    }
    reachableAtStart = new Set(
      Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        isReachable,
      ),
    )
  }
  const answerPress = async (
    { pressed, control }: Press,
    before: ReadonlySet<HTMLElement> | null,
    filled: ReadonlySet<HTMLInputElement | HTMLTextAreaElement>,
    sequence: number,
  ): Promise<void> => {
    await pressSettled(pressed, root)
    // Ignore an earlier press that settled after a newer press began, or a control that stayed reachable / kept focus
    if (
      sequence !== pressSequence ||
      isReachable(pressed) ||
      !isFocusLost(root.ownerDocument.activeElement)
    ) {
      return
    }
    // A label that went with its press leaves its check box standing where the reader reaches it (the alert's Close,
    // whose box brings the alert back): the box takes the focus, as Chromium and Firefox give it on the press and Safari,
    // which focuses no pressed control, never does; else a clear that went with the words it took away gives the focus
    // back to the field it emptied
    const successor = isReachable(control)
      ? control
      : (emptiedFieldOf(filled) ?? successorOf(control, root, openerOf))
    // A specimen with no other control has nowhere to give the focus
    if (successor === null) {
      return
    }
    // A control that the press brought (the detail's Back, Start again) gives the focus back to the gone one later; one
    // that stood there already (the next cross, the alert's own box) owes it nothing
    if (before !== null && !before.has(successor)) {
      openerOf.set(successor, control)
    }
    handFocus(successor, { preventScroll: true })
    revealKeyboardFocus(successor)
  }
  const notePress = (event: MouseEvent): void => {
    const press = pressOf(event.target)
    const before = reachableAtStart
    // A press on no control, on a control that could not take the focus as the press began (the live label of an inert
    // field in a picture held in hover), and a press inside a popover hand nothing on here; a label's press reaches its
    // check box with a second click, whose answer finds the focus already handed on
    if (
      press === null ||
      (before !== null && !before.has(press.control)) ||
      press.control.closest('[popover]') !== null
    ) {
      return
    }
    // Advance the sequence only for a new control so a label's click and its synthetic control click stay one press
    if (press.control !== latestControl) {
      pressSequence += 1
      latestControl = press.control
    }
    // The fields are read in the click's capture, before a reset empties them
    void answerPress(press, before, fieldsWithWords(root), pressSequence)
  }
  // A pointer's press and a key's press begin before the click that the press makes
  root.addEventListener('pointerdown', noteStart, true)
  root.addEventListener('keydown', noteStart, true)
  root.addEventListener('click', notePress, true)
  return (): void => {
    root.removeEventListener('pointerdown', noteStart, true)
    root.removeEventListener('keydown', noteStart, true)
    root.removeEventListener('click', notePress, true)
  }
}
