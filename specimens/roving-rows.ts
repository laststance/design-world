/** The mark a static specimen puts on the element that holds a row of toggles that takes one Tab stop. */
const ROVING_ROW = '[data-roving]'

/** The controls of a marked row that the keys walk: every check box, radio and button that is not disabled. */
const ROW_CONTROL = 'input:not([disabled]), button:not([disabled])'

/** Where each key takes the focus in a row, from its place and the number of controls: the arrows wrap at the ends. */
const MOVES: Readonly<
  Partial<Record<string, (at: number, count: number) => number>>
> = {
  ArrowRight: (at, count) => (at + 1) % count,
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowLeft: (at, count) => (at - 1 + count) % count,
  ArrowUp: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_at, count) => count - 1,
}

/**
 * Lists the controls of a marked row, in their order.
 *
 * @param row - The marked row.
 * @returns Its controls that are not disabled.
 */
function controlsOf(row: Element): HTMLElement[] {
  return [...row.querySelectorAll<HTMLElement>(ROW_CONTROL)]
}

/**
 * Gives one control of a row the row's one Tab stop, and takes the others off the Tab path.
 *
 * @param row - The marked row.
 * @param current - The control that keeps the Tab stop.
 */
function holdTabStop(row: Element, current: HTMLElement): void {
  // The current control is the one Tab stop, the others are reached by the keys
  for (const control of controlsOf(row)) {
    control.tabIndex = control === current ? 0 : -1
  }
}

/**
 * Gives each marked row of the page that has no Tab stop yet its first control; a row that has one keeps it, the
 * control that last held the focus.
 *
 * @param page - The specimen's document.
 */
function settleRows(page: Document): void {
  // Every marked row of the page, whenever the page drew it
  for (const row of page.querySelectorAll(ROVING_ROW)) {
    const controls = controlsOf(row)
    const [first] = controls
    // A row with a Tab stop of its own keeps it
    if (
      first !== undefined &&
      !controls.some((control) => control.getAttribute('tabindex') === '0')
    ) {
      holdTabStop(row, first)
    }
  }
}

/**
 * Finds the marked row and the control of it that a key press reached, if any.
 *
 * @param target - What the key press reached.
 * @returns The row and the control, or `null` when the key is not a row's.
 */
function rowOfTarget(
  target: EventTarget | null,
): { readonly row: Element; readonly control: HTMLElement } | null {
  // Only an element stands in a row
  if (!(target instanceof HTMLElement)) {
    return null
  }
  const row = target.closest(ROVING_ROW)
  return row === null ? null : { row, control: target }
}

/**
 * Makes each row of toggles that a static specimen marks with `data-roving` one Tab stop, as a toggle group is (the
 * entry's sources: Radix's and Base UI's ToggleGroup, and the toolbar pattern they follow). The control that last held
 * the focus keeps the row's Tab stop, the first one before any; the arrow keys move the focus along the row and wrap at
 * its ends, Home and End go to its first and last control, and Enter turns a check box on and off as Space does. A
 * static specimen has no script of its own (`specimen-files.test.ts`), so the host runs this for every one of them, as
 * it runs {@link scrollRegionsByKey}.
 *
 * Wired into {@link SpecimenHost}'s `FrameBridge`.
 *
 * @param view - The specimen page's window.
 * @returns Removes the listeners when the specimen host unmounts.
 *
 * @example
 * ```ts
 * const stop = walkRovingRows(window)
 * stop()
 * ```
 */
export function walkRovingRows(view: Window): () => void {
  const page = view.document
  settleRows(page)
  const onFocusIn = (event: FocusEvent): void => {
    const reached = rowOfTarget(event.target)
    // A control of a marked row that takes the focus, by a key or a press, keeps the row's Tab stop
    if (reached?.control.matches(ROW_CONTROL) === true) {
      holdTabStop(reached.row, reached.control)
    }
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    // A Tab lands on each row's one stop, also in a row the page drew after the host
    if (event.key === 'Tab') {
      settleRows(page)
      return
    }
    const reached =
      event.ctrlKey || event.metaKey ? null : rowOfTarget(event.target)
    // A key outside a marked row, or with Control or Command, is left to the browser
    if (reached !== null) {
      walkRow(event, reached.row, reached.control)
    }
  }
  page.addEventListener('focusin', onFocusIn)
  page.addEventListener('keydown', onKeyDown)
  return (): void => {
    page.removeEventListener('focusin', onFocusIn)
    page.removeEventListener('keydown', onKeyDown)
  }
}

/**
 * Answers a key press on a control of a marked row: an arrow, Home or End moves the focus, and Enter presses a check
 * box; any other key is left to the browser.
 *
 * @param event - The key press.
 * @param row - The marked row.
 * @param control - The control the key reached.
 */
function walkRow(
  event: KeyboardEvent,
  row: Element,
  control: HTMLElement,
): void {
  // Enter turns a check box on and off, as Space does natively
  if (event.key === 'Enter' && control instanceof HTMLInputElement) {
    event.preventDefault()
    control.click()
    return
  }
  const move = MOVES[event.key]
  const controls = controlsOf(row)
  const at = controls.indexOf(control)
  // A key that moves nothing, or a control the row does not walk, is left alone
  if (move !== undefined && at !== -1) {
    event.preventDefault()
    controls[move(at, controls.length)]?.focus()
  }
}
