/** The kind of the reader's last input in a document: a key, a pointer's press, or nothing heard yet. */
type LastInput = 'key' | 'pointer' | 'none'

/** Keys that only change another key or a press: a mouse reader holds one while clicking, so none of them counts. */
const MODIFIER_KEYS = new Set(['Alt', 'Control', 'Meta', 'Shift', 'AltGraph'])

/**
 * Starts hearing a document's inputs and returns what a focus that a script makes now should say about its ring.
 *
 * A focus that a script hands on says whose it is (`DESIGN.md`, "A focus that a script hands on says whose it is"):
 * the keyboard's ring after a key, none after a press by a mouse, a finger or a pen. Without it the browser guesses,
 * copying the ring of the control that held the focus (Chromium, Firefox) or ringing every scripted focus (WebKit), so a
 * tap that took a control away drew the keyboard's ring on the control that took its place (#655). Both inputs are heard
 * in the capture phase, before any control's own handler moves the focus.
 *
 * {@link handFocus} reads the specimen's own document through it; the specimen host's bridge reads the page that frames
 * the specimen, where the press or the key that enters the stage is made.
 *
 * @param target - The document whose inputs count.
 * @param signal - Stops the hearing when it aborts (a frame that is torn down stops hearing the page around it).
 * @returns The value to pass as `focusVisible`: true after a key, false after a press, `undefined` (the browser's own
 *   guess) before either.
 *
 * @example
 * ```ts
 * const focusVisibleNow = hearLastInput(document)
 * element.focus({ focusVisible: focusVisibleNow() })
 * ```
 */
export function hearLastInput(
  target: Document,
  signal?: AbortSignal,
): () => boolean | undefined {
  let lastInput: LastInput = 'none'
  target.addEventListener(
    'keydown',
    (event) => {
      // A modifier held for a click says nothing about the keyboard
      if (!MODIFIER_KEYS.has(event.key)) {
        lastInput = 'key'
      }
    },
    { capture: true, signal },
  )
  target.addEventListener(
    'pointerdown',
    () => {
      lastInput = 'pointer'
    },
    { capture: true, signal },
  )
  return (): boolean | undefined => {
    // Nothing heard yet: the browser decides, as it does for a focus on arrival
    if (lastInput === 'none') {
      return undefined
    }
    return lastInput === 'key'
  }
}

/** What a focus in this specimen's own document should say, heard from the moment the module loads. */
const focusVisibleInOwnDocument: () => boolean | undefined =
  typeof document === 'undefined'
    ? (): undefined => undefined
    : hearLastInput(document)

/**
 * Hands the focus to an element and says whose it is: the keyboard's ring when the reader's last input was a key, none
 * when it was a press.
 *
 * A control that a press takes away hands the focus on (`DESIGN.md`, "Focus never falls to the page body"); the control
 * that takes it must draw the ring only for a keyboard reader. Every hand-over of a specimen calls it in place of a bare
 * `focus()`: the shared ones ({@link changeAndFocusInPlace}, the static specimens' {@link passFocusFromGoneControls}
 * and {@link returnFocusFromPopovers}) and a specimen's own.
 *
 * @param element - The element that takes the focus; nothing happens when there is none.
 * @param options - Whether the move scrolls (`preventScroll`), as for `focus()`.
 *
 * @example
 * ```ts
 * handFocus(readButtonRef.current, { preventScroll: true })
 * ```
 */
export function handFocus(
  element: HTMLElement | null | undefined,
  options: { readonly preventScroll?: boolean } = {},
): void {
  const focusVisible = focusVisibleInOwnDocument()
  // Nothing heard yet: no word on the ring, so the browser decides
  if (focusVisible === undefined) {
    element?.focus(options)
    return
  }
  element?.focus({ ...options, focusVisible })
}

/**
 * Hands the focus on as {@link handFocus} does, and scrolls to the element only when the reader's last input was a key.
 *
 * A press that takes its control away, or ends a phase, hands the focus on (`DESIGN.md`, "Focus never falls to the page
 * body"). A bare `focus()` scrolls the element into view, and the element is often far from the pointer (a heading at
 * the top, a row put back higher up), so the page slid under the pointer that had just pressed (`DESIGN.md`, "A press
 * holds in every state of its specimen", #657). A keyboard reader still sees the focus brought into view. The phase
 * hand-overs of the staged tests (aesthetic usability, cognitive load, onboarding), the toast's put-back and close, the
 * filter's clear and the scheduler's today button call it.
 *
 * @param element - The element that takes the focus; nothing happens when there is none.
 *
 * @example
 * ```ts
 * handFocusWherePressed(headingRef.current)
 * ```
 */
export function handFocusWherePressed(
  element: HTMLElement | null | undefined,
): void {
  handFocus(element, { preventScroll: focusVisibleInOwnDocument() !== true })
}
