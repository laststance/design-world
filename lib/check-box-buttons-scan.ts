import { Window } from 'happy-dom'
import type { Element } from 'happy-dom'

/**
 * The scan of the controls that a static specimen draws as a button over a hidden check box: it reads a static
 * specimen's markup with happy-dom's parser and names each such label. A control drawn as a button answers a press, a
 * tap, Enter and Space; a check box takes Space and no Enter in any engine, which the specimen host now gives a box
 * hidden with `.vh` ({@link pressHiddenBoxesOnEnter}, #1063), and on the fourteen pages of #1039 such a control became a button
 * first, which this scan holds (`DESIGN.md`, "A static specimen that must answer a press with no script": a tag's cross, a toast's Dismiss,
 * Follow and Like took no Enter on fourteen pages, #1039, after the scrim's dialog and the status page's upload, #1016,
 * #1018). It is a module of its own so that its test can run it in a worker thread, where V8's coverage does not run
 * (`findings-without-coverage.ts`), as the scan of the held-on copies does.
 */

/** The window whose parser reads every specimen's markup: a window of its own for each specimen cost more. */
const PARSING_WINDOW = new Window()

/**
 * The classes that draw a control as a button in the static specimens: a button (`btn`), a cross (`x`, `xb`), a menu
 * item (`xi`), a line's add mark (`add`), an action (`act`) and a control that brings a thing back (`again`).
 */
const BUTTON_CLASSES: readonly string[] = [
  'btn',
  'x',
  'xb',
  'xi',
  'add',
  'act',
  'again',
]

/**
 * The words that a specimen with a check box holds. A specimen whose markup holds no such word has no label of a check
 * box for the parser to find, so it is not parsed: the parser is the cost of the scan.
 */
const CHECK_BOX_WORDS = /checkbox/iu

/** A row of toggles that the specimen host walks with the arrow keys, and whose host answers Enter on a check box. */
const ROVING_ROW = '[data-roving]'

/**
 * Finds the check box that a label draws: the field its `for` names, or else the first field inside it, as a browser
 * finds a label's control.
 *
 * @param label - The label.
 * @returns The check box, or `null` when the label draws none.
 */
function checkBoxOf(label: Element): Element | null {
  const named = label.getAttribute('for')
  const field =
    named === null
      ? label.querySelector('input, select, textarea, button')
      : label.ownerDocument.getElementById(named)
  // A browser reads the type in any letter case, which happy-dom's attribute selector does not
  return field?.localName === 'input' &&
    field.getAttribute('type')?.toLowerCase() === 'checkbox'
    ? field
    : null
}

/**
 * Tells whether a label is drawn as a button over a hidden check box that a reader reaches: its check box is hidden
 * with `.vh`, its class is one of {@link BUTTON_CLASSES}, and it stands in no row the host walks ({@link ROVING_ROW})
 * and in no picture (`inert`).
 *
 * @param label - A label of the specimen.
 * @returns Whether the label is drawn as a button of #1039's classes over a hidden check box.
 */
function isButtonOverHiddenCheckBox(label: Element): boolean {
  const checkBox = checkBoxOf(label)
  return (
    checkBox?.classList.contains('vh') === true &&
    BUTTON_CLASSES.some((name) => label.classList.contains(name)) &&
    label.closest(ROVING_ROW) === null &&
    label.closest('[inert]') === null &&
    checkBox.closest('[inert]') === null
  )
}

/**
 * Names each label of a static specimen that is drawn as a button over a check box hidden with `.vh`
 * ({@link isButtonOverHiddenCheckBox}): on the fourteen pages of #1039 such a control is a `<button popovertarget>`, and
 * a true toggle in a row keeps its check box in a row marked `data-roving`.
 *
 * @param markup - The specimen's markup, with its style blocks taken out.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each such label: the file, the label's classes and its words.
 *
 * @example
 * ```ts
 * checkBoxButtons('<label class="x"><input class="vh" type="checkbox"><span>Remove</span></label>', 'tag.html')
 * // => ['tag.html: <label class="x"> draws a button over a hidden check box: "Remove"']
 * ```
 */
export function checkBoxButtons(markup: string, file: string): string[] {
  // A specimen that writes no check box has no label of one
  if (!CHECK_BOX_WORDS.test(markup)) {
    return []
  }
  // The parser reads the markup as a browser does, and runs none of it
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  return [...document.querySelectorAll('label')]
    .filter(isButtonOverHiddenCheckBox)
    .map(
      (label) =>
        `${file}: <label class="${label.getAttribute('class') ?? ''}"> draws a button over a hidden check box: "${label.textContent.replace(/\s+/gu, ' ').trim()}"`,
    )
}

/**
 * Runs {@link checkBoxButtons} on each specimen of a list: the call the test makes of the worker thread, whose answer is
 * one list of lines.
 *
 * @param specimens - Each specimen's path and markup, with its style blocks taken out.
 * @returns The findings of every specimen, in the list's order.
 *
 * @example
 * ```ts
 * checkBoxButtonsIn([{ file: 'tag.html', markup: '<label class="x"><input class="vh" type="checkbox">Remove</label>' }])
 * // => ['tag.html: <label class="x"> draws a button over a hidden check box: "Remove"']
 * ```
 */
export function checkBoxButtonsIn(
  specimens: readonly { readonly file: string; readonly markup: string }[],
): string[] {
  return specimens.flatMap(({ file, markup }) => checkBoxButtons(markup, file))
}
