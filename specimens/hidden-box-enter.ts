/** A row of toggles that the specimen host walks with the arrow keys, whose own rule answers Enter ({@link walkRovingRows}). */
const ROVING_ROW = '[data-roving]'

/**
 * Tells whether a key press is Enter, pressed once with no modifier, on a live check box or radio that a static
 * specimen hides with `.vh` and draws by its label, outside a row whose own rule answers Enter.
 *
 * @param event - The key press.
 * @returns The hidden box the press reached, or `null` when the press is no such Enter.
 */
function hiddenBoxOfEnter(event: KeyboardEvent): HTMLInputElement | null {
  const box = event.target
  const isPlainEnter =
    event.key === 'Enter' &&
    !event.repeat &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  return isPlainEnter && isHiddenBox(box) && box.closest(ROVING_ROW) === null
    ? box
    : null
}

/**
 * Tells whether an element is a check box or a radio hidden with `.vh`, which a label draws.
 *
 * @param element - What a key press reached.
 * @returns Whether it is such a box.
 */
function isHiddenBox(element: EventTarget | null): element is HTMLInputElement {
  return (
    element instanceof HTMLInputElement &&
    (element.type === 'checkbox' || element.type === 'radio') &&
    element.classList.contains('vh')
  )
}

/**
 * Presses a static specimen's hidden check box or radio on Enter as Space presses it, whatever its label draws.
 *
 * A static specimen draws many of its controls as the label of a check box or a radio hidden with `.vh`: a pick, a
 * segment, a tab, a switch, a check item, a toolbar's toggle, a menu button, a disclosure's triangle, a settings row.
 * A check box and a radio take Space and no Enter in every engine, so a reader who pressed Enter on a toolbar's Bold,
 * a combo button's More save options or an outline's triangle got nothing (#1063, after the fourteen pages of #1039).
 * The host presses such a box on Enter once, and stops the key's own work, which in a form would send the form. A row
 * marked `data-roving` answers Enter by its own rule, and a box the label of a page draws as a real check box keeps the
 * browser's keys where it is shown: only a hidden box is pressed.
 *
 * The static specimen's component ({@link staticSpecimen}) connects it to the block that holds the markup, once the
 * block is on the page.
 *
 * @param root - The block that holds the specimen's markup.
 * @returns A function that disconnects the rule.
 *
 * @example
 * ```ts
 * const release = pressHiddenBoxesOnEnter(block)
 * // <label class="tbi"><input class="vh" type="checkbox">Bold</label>: Enter on the box ticks it
 * release()
 * ```
 */
export function pressHiddenBoxesOnEnter(root: HTMLElement): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    const box = hiddenBoxOfEnter(event)
    // Only Enter on a hidden box is the host's to answer
    if (box === null) {
      return
    }
    event.preventDefault()
    box.click()
  }
  root.addEventListener('keydown', onKeyDown)
  return (): void => {
    root.removeEventListener('keydown', onKeyDown)
  }
}
