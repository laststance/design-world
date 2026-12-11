/**
 * Tells whether a press is one a browser answers by its label's own activation: the main button and no modifier key.
 *
 * @param event - The press.
 * @returns Whether the label will hand the press to its control.
 */
function isPlainPress(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

/** The inputs a label draws as a choice. */
const CHOICE_TYPES: ReadonlySet<string> = new Set(['checkbox', 'radio'])

/**
 * Finds the choice that a press on a label hands its activation to: the check box or radio the label is for, or the
 * button of a switch or a check box that a label wraps (Base UI's), when the press landed on the label and not on the
 * choice itself.
 *
 * @param event - The press.
 * @returns The choice, or `null` for a press that no label hands on, or that landed on the choice itself.
 */
function choiceOfLabelPress(event: MouseEvent): HTMLElement | null {
  const target = event.target instanceof Element ? event.target : null
  const control = target?.closest('label')?.control ?? null
  const isChoice =
    control instanceof HTMLButtonElement ||
    (control instanceof HTMLInputElement && CHOICE_TYPES.has(control.type))
  return isChoice && !control.contains(target) && !control.matches(':disabled')
    ? control
    : null
}

/** How many frames after a press on a label a scroll of the boxes around it is put back: the label's own focus, and a
 * focus that a component hands on from its hidden input, scroll in the first. */
const FRAMES_HELD = 3

/** Inputs by which the reader moves the page themselves: the hold lets go at once, and never scrolls against them. */
const READER_MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/** Where one box that scrolls stood. */
interface ScrollerPlace {
  readonly box: Element
  readonly top: number
  readonly left: number
}

/**
 * Notes where every box that scrolls around an element stands: its ancestors that let their content scroll, and the
 * document's own scrolling.
 *
 * @param element - The pressed label.
 * @returns The places.
 */
function scrollersAround(element: Element): ScrollerPlace[] {
  const view = element.ownerDocument.defaultView
  const boxes: Element[] = []
  // Each ancestor, from the nearest
  for (let box = element.parentElement; box !== null; box = box.parentElement) {
    const overflow = view?.getComputedStyle(box).overflowY ?? 'visible'
    // A box that lets its content scroll is one a focus can scroll
    if (overflow === 'auto' || overflow === 'scroll') {
      boxes.push(box)
    }
  }
  const page = element.ownerDocument.scrollingElement
  return [...boxes, ...(page === null ? [] : [page])].map((box) => ({
    box,
    top: box.scrollTop,
    left: box.scrollLeft,
  }))
}

/**
 * Puts the boxes around a pressed label back where they stood whenever one scrolls in the next {@link FRAMES_HELD}
 * frames: a scroll event comes before its frame is painted, so no frame shows the move. The reader's own move ends it.
 *
 * @param places - Where the boxes stood at the press.
 * @param view - The window of the document.
 */
function keepScrollersStill(
  places: readonly ScrollerPlace[],
  view: Window,
): void {
  const hold = new AbortController()
  const putBack = (): void => {
    // Each box that moved goes back
    for (const { box, top, left } of places) {
      // Only a box that moved is touched
      if (box.scrollTop !== top || box.scrollLeft !== left) {
        box.scrollTo({ top, left, behavior: 'instant' })
      }
    }
  }
  view.addEventListener('scroll', putBack, {
    capture: true,
    signal: hold.signal,
  })
  // The reader's own move ends the hold
  for (const type of READER_MOVES) {
    view.addEventListener(
      type,
      () => {
        hold.abort()
      },
      { capture: true, once: true, signal: hold.signal },
    )
  }
  let framesLeft = FRAMES_HELD
  const count = (): void => {
    putBack()
    framesLeft -= 1
    // The hold ends after its frames, or once the reader has moved
    if (framesLeft <= 0 || hold.signal.aborted) {
      hold.abort()
      return
    }
    view.requestAnimationFrame(count)
  }
  view.requestAnimationFrame(count)
}

/**
 * Keeps a press on a label that draws a check box, a radio or a switch from scrolling the page.
 *
 * It exists because a static specimen draws many of its choices as labels over a hidden input (a chip, a pill, a row, a
 * block of an article: `.sp input.vh`, which fills its label), and a label hands a press to its input by focusing it,
 * and a browser scrolls a focused element that lies inside its scroller's 64px of scroll padding (`SpecimenDocument.astro`)
 * until it lies outside it: a chip pressed 20px above the window's foot went 318 to 380px up from under the pointer, and
 * a block of an article whose input fills it went up 47 to 193px (issue #657). The press focuses the input first, with no
 * scroll, so that the label's own focus finds it focused and scrolls nothing; the choice still changes, by the label's
 * own activation. A component that hands the focus on from its hidden input to the part it draws (Base UI's switch, in
 * the unsaved changes guard's Test mode) scrolls all the same, 256px in a phone's stage, so for a few frames the boxes
 * around the label are also put back where they stood ({@link keepScrollersStill}). A focus by the keyboard is no press:
 * the Tab key still brings a choice into view.
 *
 * Called by the specimen host once the specimen has mounted (the way {@link holdFragmentLinks} is), and undone when the host
 * unmounts.
 *
 * @param view - The window of the specimen's document.
 * @returns The function that takes the listener away.
 *
 * @example
 * ```ts
 * const release = holdLabelPresses(window)
 * release()
 * ```
 */
export function holdLabelPresses(view: Window): () => void {
  const hold = (event: MouseEvent): void => {
    const choice = isPlainPress(event) ? choiceOfLabelPress(event) : null
    const label =
      event.target instanceof Element ? event.target.closest('label') : null
    // A press that no label hands to a choice is the browser's alone
    if (choice === null || label === null) {
      return
    }
    keepScrollersStill(scrollersAround(label), view)
    // A choice that has the focus already takes no second one
    if (view.document.activeElement !== choice) {
      // A press by a pointer: the focus that the label would give draws no keyboard ring either
      choice.focus({ preventScroll: true, focusVisible: false })
    }
  }
  // Captured, so that the focus is taken before the label's activation, which follows the press's last listener
  view.document.addEventListener('click', hold, true)
  return (): void => {
    view.document.removeEventListener('click', hold, true)
  }
}

/**
 * Keeps the boxes that scroll around a pressed control where they stand for the next few frames, as a label press does
 * ({@link holdLabelPresses}).
 *
 * It exists for a control whose press opens a list that takes the focus: Base UI's select focuses its chosen item as its
 * list opens, the browser scrolls the item out of the window's 64px of scroll padding, and the page moved under the
 * finger that pressed (5px in a phone's stage for the rule editor's criterion of rule 7; issue #657). The list's own
 * scroll is no box around the control, so it still brings its item into view. The reader's own move ends the hold.
 *
 * The rule editor's pop-up buttons call it from their click.
 *
 * @param control - The control just pressed.
 *
 * @example
 * ```tsx
 * <Select.Trigger onClick={(event) => { holdPageAroundPress(event.currentTarget) }} />
 * ```
 */
export function holdPageAroundPress(control: Element): void {
  const view = control.ownerDocument.defaultView
  // A control outside a window has no page to hold
  if (view === null) {
    return
  }
  keepScrollersStill(scrollersAround(control), view)
}
