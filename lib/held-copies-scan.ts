import { Window } from 'happy-dom'
import type { Document, Element } from 'happy-dom'

import { HELD_STATE_CLASSES, HELD_STATE_SELECTOR } from './held-states.ts'

/**
 * The scan of the held-on copies of `specimen-rules.test.ts`: it reads a static specimen's markup with happy-dom's
 * parser and names each copy of a state that a reader's Tab can still reach, and each live control of a held frame (a
 * held row, a held strip, the card of a held field, a frame whose own name says it is held). It is a module of its own
 * so that the test can run it in a worker thread, where V8's coverage does not run (`findings-without-coverage.ts`):
 * under the coverage of CI the parser took 75 % of the test's time, up to 1.8 s (#567).
 */

/** The window whose parser reads every specimen's markup: a window of its own for each specimen cost more. */
const PARSING_WINDOW = new Window()

/**
 * The word with which a frame's own name says that the frame holds a state on: "Rate this recipe, hover held at four",
 * "Sections with focus held", "Hover, held on". A whole word, so that "upheld" names no held frame.
 */
const HELD_NAME_WORD = /\bheld\b/iu

/**
 * The words that a specimen with a held-on copy of a state holds: the class of any held state
 * ({@link HELD_STATE_CLASSES}: `is-hover`, `is-focus`, `is-active`, `is-pressed` and the others), in any letter case (a
 * page with no doctype is in quirks mode, where a class selector ignores the case), a class attribute that holds a
 * character reference, which the parser reads as the characters it stands for (`is&#45;focus`), the word with which a
 * frame's name says it is held ({@link HELD_NAME_WORD}), or a name whose word the raw markup may not hold whole: an
 * `aria-label`'s value with a character reference (`h&#101;ld`, the CodeRabbit CLI review of #1085), a legend whose
 * words hold a reference or an element (`he<span>ld</span>`, the review of #1122), or an `aria-labelledby`, whose words
 * stand elsewhere. Those three are each way markup can write a name (an attribute's value holds no element), and the
 * last two add 10 of the 440 static specimens to the 235 the rest parse; parsing every page with a fieldset or a label
 * (404) found nothing more. A specimen whose markup holds none of them has no copy for the parser to find, so it is not
 * parsed: the parser is the cost of the scan, and under coverage it took 2.4 s of the test's 5 on a runner of CI.
 */
export const HELD_COPY_WORDS = new RegExp(
  `${HELD_STATE_CLASSES.join('|')}|class\\s*=\\s*(?:"[^"]*&|'[^']*&|[^\\s"'>]*&)|${HELD_NAME_WORD.source}|aria-label\\s*=\\s*(?:"[^"]*&|'[^']*&|[^\\s"'>]*&)|<legend\\b[^>]*>(?:(?!</legend>)[^&<])*(?:&|<(?!/legend>))|aria-labelledby|\\binert\\b`,
  'iu',
)

/** The elements that take the focus from a Tab or a press. */
const FOCUSABLE =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable=""], [contenteditable="true"], iframe, audio[controls], video[controls]'

/** The classes of the held states, in lower case, which a held row's options leave out of their shape. */
const HELD_CLASS_NAMES: ReadonlySet<string> = new Set(HELD_STATE_CLASSES)

/** The form controls that a disabled `fieldset` round them disables too. */
const FIELDSET_CONTROL = 'button, input, select, textarea'

/**
 * Tells whether a disabled `fieldset` round a form control disables it: every one does, but for a control inside the
 * fieldset's first `legend`, which stays live (HTML, "the fieldset element").
 *
 * @param control - A control of the page.
 * @returns Whether a disabled fieldset round it takes it out of reach.
 */
function isDisabledByAFieldset(control: Element): boolean {
  // A link, a summary or an element with a tabindex takes no state from a fieldset
  if (!control.matches(FIELDSET_CONTROL)) {
    return false
  }
  // Each disabled fieldset round the control, the nearest first, disables it unless it stands in that one's first legend
  for (
    let fieldset = control.parentElement?.closest('fieldset[disabled]') ?? null;
    fieldset !== null;
    fieldset = fieldset.parentElement?.closest('fieldset[disabled]') ?? null
  ) {
    // A control outside the first legend of a disabled fieldset is disabled
    if (!(
      fieldset.querySelector(':scope > legend')?.contains(control) ?? false
    )) {
      return true
    }
  }
  return false
}

/**
 * Lists the controls inside an element (the element itself among them) that a reader's Tab or press can reach.
 *
 * @param element - The element.
 * @returns The focusable controls that nothing made inert or disabled, by their own attribute or by a disabled
 * `fieldset` round them.
 */
function reachableIn(element: Element): Element[] {
  return [
    ...(element.matches(FOCUSABLE) ? [element] : []),
    ...element.querySelectorAll(FOCUSABLE),
  ].filter(
    (control) =>
      control.closest('[inert]') === null &&
      !control.hasAttribute('disabled') &&
      !isDisabledByAFieldset(control),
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

/** The fields that a reader types into or chooses with: a held copy of one pictures the field's state. */
const FIELD = 'input:not([type="hidden"]), select, textarea'

/**
 * Tells whether an element is a live original that a held frame can copy: it holds a live control and no held-on copy.
 * Two frames that each hold a copy (the Hover cell's button beside its held hover, the Press cell's beside its held
 * press) copy no live original of each other, and nor does a row whose every option is disabled.
 *
 * @param element - An element of the page.
 * @returns Whether the element holds a live control and no held-on copy.
 */
function isLiveOriginal(element: Element): boolean {
  return (
    !element.matches(HELD_STATE_SELECTOR) &&
    element.querySelector(HELD_STATE_SELECTOR) === null &&
    reachableIn(element).length > 0
  )
}

/**
 * Lists, for each tag of a page, its elements by their shape ({@link shapeOf}), so that a held copy's ancestor finds the
 * elements it may copy. The lists are made once for each tag that a held copy's ancestors have, the first time one asks
 * for it: the shapes, and not the parse, are the cost of a page with many elements of a tag.
 */
class ShapesOfAPage {
  private readonly elementsByTag = new Map<string, Map<string, Element[]>>()

  private readonly document: Document

  /**
   * Builds the lists of one page.
   *
   * @param document - The page.
   */
  constructor(document: Document) {
    this.document = document
  }

  /**
   * Tells whether a live original of the page ({@link isLiveOriginal}) has an element's tag and shape: the element
   * copies it.
   *
   * @param element - The element, which holds a held-on copy.
   * @returns Whether another element of its tag and shape is a live original.
   */
  copiesALiveOriginal(element: Element): boolean {
    const sameShape = this.shapesOf(element.localName).get(shapeOf(element))
    return (sameShape ?? []).some(
      (other) => other !== element && isLiveOriginal(other),
    )
  }

  /**
   * Lists the elements of one tag by their shape, the first time they are asked for.
   *
   * @param tag - The tag.
   * @returns The elements of the tag, by shape.
   */
  private shapesOf(tag: string): Map<string, Element[]> {
    const known = this.elementsByTag.get(tag)
    // A tag already read is not read again
    if (known !== undefined) {
      return known
    }
    const byShape = new Map<string, Element[]>()
    // Each element of the tag joins the list of its shape
    for (const element of this.document.getElementsByTagName(tag)) {
      const shape = shapeOf(element)
      const sameShape = byShape.get(shape) ?? []
      sameShape.push(element)
      byShape.set(shape, sameShape)
    }
    this.elementsByTag.set(tag, byShape)
    return byShape
  }
}

/**
 * Finds the held frames of one held-on copy: each element round the copy that copies another element of the page (the
 * same tag, and children of the same shape, {@link shapeOf}) to hold one part's state on, and the form of a copy that
 * is or holds a field. A held row is such a frame: "Tab to the first row for the real ring; the second row holds it on"
 * (#944). So is a strip that copies the live strip of another cell to hold one link's focus on (the site header's,
 * #1031), a row of tabs that copies the live row of another cell to hold one tab's press on (#1033), and the card of a
 * field held in its focus, whose list of recent searches or suggestions is part of the state the card pictures (#1014).
 * The whole of a held frame is a picture: a press on one of its other parts would change what the frame holds, or do
 * nothing at all.
 *
 * @param copy - The held-on copy.
 * @param shapes - The shapes of the copy's page.
 * @returns The frames round the copy, the innermost first.
 */
function heldFramesOf(copy: Element, shapes: ShapesOfAPage): Element[] {
  const fieldForm =
    copy.matches(FIELD) || copy.querySelector(FIELD) !== null
      ? copy.closest('form')
      : null
  const frames: Element[] = []
  // Every element round the copy, up to the page's root, may copy another element of the page
  for (
    let ancestor = copy.parentElement;
    ancestor !== null;
    ancestor = ancestor.parentElement
  ) {
    // The form of a held field pictures the field's state whole, and a copy of another element holds one part's state
    if (ancestor === fieldForm || shapes.copiesALiveOriginal(ancestor)) {
      frames.push(ancestor)
    }
  }
  return frames
}

/**
 * Reads the name a frame gives itself, as a reader hears it: its `aria-labelledby` (the words of each element it names),
 * else its `aria-label`, else, for a fieldset, the words of its first `legend`.
 *
 * @param frame - An element of the page.
 * @returns The frame's own name, with its spaces folded, or an empty string when it gives itself none.
 */
function ownNameOf(frame: Element): string {
  const labelledBy = (frame.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/u)
    .map((id) => frame.ownerDocument.getElementById(id)?.textContent ?? '')
    .join(' ')
    .trim()
  const legend =
    frame.localName === 'fieldset'
      ? frame.querySelector(':scope > legend')
      : null
  const label = (frame.getAttribute('aria-label') ?? '').trim()
  // An aria-labelledby that names no element's words gives way to the aria-label, and an empty aria-label to the
  // legend, as they do for a reader
  const name =
    labelledBy === ''
      ? label === ''
        ? (legend?.textContent ?? '')
        : label
      : labelledBy
  return name.replace(/\s+/gu, ' ').trim()
}

/**
 * Lists the frames whose own name says that they hold a state on ({@link HELD_NAME_WORD}): "Rate this recipe, hover
 * held at four" (the rating's second row, whose stars a class outside the held list lights, #1085), "Card, width error
 * held" (the inspector's card of a field held in its error, #1092). The name is the mark the site writes on a held
 * frame whatever draws its state, so such a frame is a picture whole: a press on one of its parts changes what it holds
 * or does nothing (the class of #944).
 *
 * @param document - The page.
 * @returns Each frame named held, in the page's order.
 */
function namedHeldFrames(document: Document): Element[] {
  return [
    ...document.querySelectorAll('[aria-labelledby], [aria-label], fieldset'),
  ].filter((frame) => HELD_NAME_WORD.test(ownNameOf(frame)))
}

/**
 * Names the copies of a state held on by a class ({@link HELD_STATE_SELECTOR}: the hover, the focus, the press, the
 * drag) that a reader's Tab or press can still reach: the copy is, or holds, a focusable control that nothing made
 * inert. A held-on state is a picture, whichever state it is; a copy that can take the focus is a Tab stop that does
 * nothing (the review of round 3, `pr218-wd-101`: 138 files held a live hover or press, and only `is-focus` was read).
 * It also names each live control of a held frame ({@link heldFramesOf}): the copy of a live row or strip, anywhere on
 * the page, whose one part holds a state on, and the card of a held field, are pictures whole (the review of version 1,
 * `v1-vl-104`, #944; its second look, #1014, #1031, #1033), and so is a frame whose own name says it is held
 * ({@link namedHeldFrames}), whatever draws its state (its third look, #1085, #1092). Each control is named once, by the
 * innermost frame round it.
 *
 * @param markup - The specimen's markup, with its style blocks taken out.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each copy that a Tab can land on.
 *
 * @example
 * ```ts
 * focusableHeldCopies('<button class="btn is-focus">Focus held</button>', 'a.html')
 * // => ['a.html: <button class="btn is-focus"> holds <button>']
 * focusableHeldCopies('<fieldset><legend>Size, hover held</legend><input type="radio"></fieldset>', 'b.html')
 * // => ['b.html: the frame named "Size, hover held" <fieldset class=""> holds a live <input>']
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
  const shapes = new ShapesOfAPage(document)
  const copiedFrames = new Set(
    copies.flatMap((copy) => heldFramesOf(copy, shapes)),
  )
  const frameOfControl = new Map<Element, Element>()
  // Each live control is named once, by the innermost held frame that holds it: the deepest frames claim theirs first
  for (const frame of [
    ...new Set([...copiedFrames, ...namedHeldFrames(document)]),
  ].sort((one, other) => depthOf(other) - depthOf(one))) {
    // A control inside a copy itself is named above
    for (const control of reachableIn(frame).filter(
      (reachable) => reachable.closest(HELD_STATE_SELECTOR) === null,
    )) {
      // A control that a frame nearer to it named keeps that frame
      if (!frameOfControl.has(control)) {
        frameOfControl.set(control, frame)
      }
    }
  }
  const framesHoldingControls = [...frameOfControl].map(
    ([control, frame]) =>
      `${file}: ${frameWords(frame, copiedFrames)} <${frame.localName} class="${frame.getAttribute('class') ?? ''}"> holds a live <${control.localName}>`,
  )
  return [
    ...copiesHoldingControls,
    ...framesHoldingControls,
    ...liveLabelsForInert(document, file),
  ]
}

/** The HTML labelable elements that a `<label>` associates with (HTML, "Labelable elements"). */
const LABELABLE_CONTROL =
  'button, input:not([type="hidden"]), meter, output, progress, select, textarea'

/**
 * Resolves the labelable control associated with a `<label>`: when a non-empty `for` attribute is present, the element
 * with that id if it is labelable; otherwise the first labelable descendant inside the `<label>` (HTML, "The label
 * element").
 *
 * @param label - One `<label>` element of a page.
 * @returns The associated labelable control, or `null` when the label associates with none.
 */
function labeledControlOf(label: Element): Element | null {
  const targetId = label.getAttribute('for')
  // An explicit for attribute overrides descendant lookup per HTML's label association rules
  if (targetId !== null && targetId !== '') {
    const target = label.ownerDocument.getElementById(targetId)
    return target !== null && target.matches(LABELABLE_CONTROL) ? target : null
  }
  return label.querySelector(LABELABLE_CONTROL)
}

/**
 * Names each live `<label>` (one outside `[inert]`) whose associated labelable control stands in an `inert` part: a
 * live label hands a pointer or touch press to its control even when that control is `inert`, flipping switches and
 * dimming rows on a held-on picture (`DESIGN.md`, "A held-on state is a picture", #1144). Decorative `inert` elements
 * inside a live label whose associated control is live are ignored.
 *
 * @param document - The parsed specimen markup.
 * @param file - The specimen's path, which each finding names.
 * @returns One line for each live `<label>` paired with an `inert` control.
 */
function liveLabelsForInert(document: Document, file: string): string[] {
  return [...document.querySelectorAll('label')]
    .filter((label) => {
      // A label already inside an inert ancestor cannot forward clicks or taps
      if (label.closest('[inert]') !== null) {
        return false
      }
      const control = labeledControlOf(label)
      return control !== null && control.closest('[inert]') !== null
    })
    .map(
      (label) =>
        `${file}: live <label class="${label.getAttribute('class') ?? ''}"> hands a press to an inert control`,
    )
}

/**
 * Counts an element's ancestors, so that the frames of a page can be taken innermost first.
 *
 * @param element - An element of the page.
 * @returns How many elements stand round it.
 */
function depthOf(element: Element): number {
  let depth = 0
  // Each ancestor up to the page's root adds one
  for (
    let ancestor = element.parentElement;
    ancestor !== null;
    ancestor = ancestor.parentElement
  ) {
    depth += 1
  }
  return depth
}

/**
 * Words a finding with the kind of its held frame: the form of a held field, the held row, strip or card that copies a
 * live one, and else the frame that its own name says is held.
 *
 * @param frame - The held frame.
 * @param copiedFrames - The page's frames found round a held copy: the forms of held fields and the copies of live ones.
 * @returns The words that come before the frame's tag in the finding.
 */
function frameWords(
  frame: Element,
  copiedFrames: ReadonlySet<Element>,
): string {
  // A frame that a held copy's shape found keeps the words it had before frames were read by their names
  if (copiedFrames.has(frame)) {
    return `the held ${frame.localName === 'form' ? 'form' : 'row'}`
  }
  return `the frame named "${ownNameOf(frame)}"`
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
