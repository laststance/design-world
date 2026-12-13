import { Window } from 'happy-dom'
import type { Element } from 'happy-dom'

import { HELD_STATE_CLASSES, HELD_STATE_SELECTOR } from './held-states.ts'

/**
 * The scan of the held-on copies of `specimen-rules.test.ts`: it reads a static specimen's markup with happy-dom's
 * parser and names each copy of a state that a reader's Tab can still reach, and each live option of a held row. It is a module of its own so that the test
 * can run it in a worker thread, where V8's coverage does not run (`findings-without-coverage.ts`): under the coverage of
 * CI the parser took 75 % of the test's time, up to 1.8 s (#567).
 */

/** The window whose parser reads every specimen's markup: a window of its own for each specimen cost more. */
const PARSING_WINDOW = new Window()

/**
 * The words that a specimen with a held-on copy of a state holds: the class of any held state
 * ({@link HELD_STATE_CLASSES}: `is-hover`, `is-focus`, `is-active`, `is-pressed` and the others), in any letter case (a
 * page with no doctype is in quirks mode, where a class selector ignores the case), or a class attribute that holds a
 * character reference, which the parser reads as the characters it stands for (`is&#45;focus`). A specimen whose markup
 * holds neither has no copy for the parser to find, so it is not parsed: the parser is the cost of the scan, and under
 * coverage it took 2.4 s of the test's 5 on a runner of CI.
 */
export const HELD_COPY_WORDS = new RegExp(
  `${HELD_STATE_CLASSES.join('|')}|class\\s*=\\s*(?:"[^"]*&|'[^']*&|[^\\s"'>]*&)`,
  'iu',
)

/** The elements that take the focus from a Tab or a press. */
const FOCUSABLE =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable=""], [contenteditable="true"], iframe, audio[controls], video[controls]'

/** The classes of the held states, in lower case, which a held row's options leave out of their shape. */
const HELD_CLASS_NAMES: ReadonlySet<string> = new Set(HELD_STATE_CLASSES)

/**
 * Lists the controls inside an element (the element itself among them) that a reader's Tab or press can reach.
 *
 * @param element - The element.
 * @returns The focusable controls that nothing made inert or disabled.
 */
function reachableIn(element: Element): Element[] {
  return [
    ...(element.matches(FOCUSABLE) ? [element] : []),
    ...element.querySelectorAll(FOCUSABLE),
  ].filter(
    (control) =>
      control.closest('[inert]') === null && !control.hasAttribute('disabled'),
  )
}

/**
 * Writes the shape of a row: each child's tag, its classes other than the held states', its name and its words.
 *
 * @param row - The row.
 * @returns The shape, the same for a held row and the live row it copies.
 */
function shapeOf(row: Element): string {
  return [...row.children]
    .map((child) =>
      [
        child.localName,
        ...[...child.classList].filter(
          (name) => !HELD_CLASS_NAMES.has(name.toLowerCase()),
        ),
        child.getAttribute('aria-label') ?? '',
        child.textContent.replace(/\s+/gu, ' ').trim(),
      ].join(' '),
    )
    .join('|')
}

/**
 * Tells whether the row that holds a held-on copy is a held row: a copy of a live row beside it (the same tag, and
 * children of the same shape, {@link shapeOf}) that holds one option's state on, as a cell that says "Tab to the first
 * row for the real ring; the second row holds it on" does. The whole of such a row is a picture, its other options with
 * it: a press on one of them would change what the row holds (#944).
 *
 * @param row - The element that holds a held-on copy.
 * @returns Whether a sibling of the row has its shape.
 */
function isHeldRow(row: Element): boolean {
  const shape = shapeOf(row)
  return [...(row.parentElement?.children ?? [])].some(
    (other) =>
      other !== row &&
      other.localName === row.localName &&
      shapeOf(other) === shape,
  )
}

/**
 * Names the copies of a state held on by a class ({@link HELD_STATE_SELECTOR}: the hover, the focus, the press, the
 * drag) that a reader's Tab or press can still reach: the copy is, or holds, a focusable control that nothing made
 * inert. A held-on state is a picture, whichever state it is; a copy that can take the focus is a Tab stop that does
 * nothing (the review of round 3, `pr218-wd-101`: 138 files held a live hover or press, and only `is-focus` was read).
 * It also names each live option of a held row ({@link isHeldRow}), the copy of a live row whose one option holds a
 * state on: the row is a picture whole (the review of version 1, `v1-vl-104`, #944).
 *
 * @param markup - The specimen's markup, with its style blocks taken out.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each copy that a Tab can land on.
 *
 * @example
 * ```ts
 * focusableHeldCopies('<button class="btn is-focus">Focus held</button>', 'a.html')
 * // => ['a.html: <button class="btn is-focus"> holds <button>']
 * ```
 */
export function focusableHeldCopies(markup: string, file: string): string[] {
  // A specimen that cannot write the class has no held-on copy
  if (!HELD_COPY_WORDS.test(markup)) {
    return []
  }
  // The parser reads the markup as a browser does, and runs none of it
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  const copies = [...document.querySelectorAll(HELD_STATE_SELECTOR)]
  const copiesHoldingControls = copies.flatMap((copy) =>
    reachableIn(copy).map(
      (control) =>
        `${file}: <${copy.localName} class="${copy.getAttribute('class') ?? ''}"> holds <${control.localName}>`,
    ),
  )
  const heldRows = new Set(
    copies.flatMap((copy) => copy.parentElement ?? []).filter(isHeldRow),
  )
  const heldRowsHoldingControls = [...heldRows].flatMap((row) =>
    reachableIn(row)
      // A control inside the copy itself is named above
      .filter((control) => control.closest(HELD_STATE_SELECTOR) === null)
      .map(
        (control) =>
          `${file}: the held row <${row.localName} class="${row.getAttribute('class') ?? ''}"> holds a live <${control.localName}>`,
      ),
  )
  return [...copiesHoldingControls, ...heldRowsHoldingControls]
}

/**
 * Names the held-on copies that a reader's Tab can still reach in some static specimens: the scan of
 * {@link focusableHeldCopies} on each, in their order.
 *
 * Called in a worker thread by the test of every static specimen, with the markup it read.
 *
 * @param specimens - Each specimen's path and markup, with its style blocks taken out.
 * @returns One line for each copy that a Tab can land on.
 *
 * @example
 * ```ts
 * focusableHeldCopiesIn([{ file: 'a.html', markup: '<button class="btn is-focus">Focus held</button>' }])
 * // => ['a.html: <button class="btn is-focus"> holds <button>']
 * ```
 */
export function focusableHeldCopiesIn(
  specimens: readonly { readonly file: string; readonly markup: string }[],
): string[] {
  return specimens.flatMap(({ file, markup }) =>
    focusableHeldCopies(markup, file),
  )
}
