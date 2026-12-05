import { countWords } from '../../lib/count-words.ts'

/** The mark of the home page's stage, which every part and every caption stands inside. */
const STAGE = '[data-home-parts]'

/** The mark of a part of the stage: its block of label, name and control. */
const PART = '[data-part]'

/** The mark of a caption item: the words of the stage's intro, or the name and definition of one part. */
const CAPTION_ITEM = '[data-caption]'

/** The two buttons of the stepper, which carry the step they take ("-1", "1"). */
const STEP_BUTTON = 'button[data-step]'

/** The stepper's group, which carries its smallest and its largest value. */
const STEPPER = '[data-stepper]'

/** The words that say how many parts the reader has tried, which the count rewrites. */
const TRIED_WORDS = '[data-tried-words]'

/** The documents that have the listeners, so that a second call for one of them adds none. */
const documentsListening = new WeakSet<Document>()

/** The events the stage listens to: three that reach a part, one that only a mouse's pointer counts for, and the change. */
const STAGE_EVENTS = [
  'pointerover',
  'pointerdown',
  'focusin',
  'click',
  'input',
] as const

/**
 * Says how many of the stage's parts the reader has tried, in the words the Progress bar's label carries.
 *
 * The stage's view writes it for the page as it is built (nothing tried yet), and {@link installHomeParts} rewrites it
 * as the reader changes parts.
 *
 * @param tried - How many parts the reader has changed.
 * @param total - How many parts there are to try.
 * @returns The count in words, with the noun in the right number.
 *
 * @example
 * ```ts
 * partsTriedWords(2, 5) // => '2 of 5 parts tried'
 * partsTriedWords(0, 1) // => '0 of 1 part tried'
 * ```
 */
export function partsTriedWords(tried: number, total: number): string {
  return `${tried} of ${countWords(total, 'part', 'parts')} tried`
}

/** Where an event of the page landed in the stage: the element, the stage it stands in and the part around it. */
interface PlaceInStage {
  readonly target: Element
  readonly stage: Element
  readonly part: HTMLElement
}

/**
 * Finds where an event landed in the stage.
 *
 * @param event - An event of the document.
 * @returns The place in a part of the stage, or `undefined` for an event anywhere else (outside the stage, or on its
 * caption or its panel's own ground), which is none of the parts'.
 */
function placeOf(event: Event): PlaceInStage | undefined {
  const target = event.target instanceof Element ? event.target : undefined
  const stage = target?.closest(STAGE)
  const part = target?.closest<HTMLElement>(PART)
  // An event outside the stage's parts is none of its business
  return target && stage && part ? { target, stage, part } : undefined
}

/**
 * Names a part: marks it `data-active` and shows its caption, in the one place where every caption stands, so that no
 * control moves.
 *
 * @param place - Where the reader reached the stage.
 */
function reach({ stage, part }: PlaceInStage): void {
  // The part that is named already leaves the caption as it is
  if (part.hasAttribute('data-active')) {
    return
  }
  // The part and its caption are lit, every other part and caption (the intro too) is not
  for (const mark of stage.querySelectorAll<HTMLElement>(
    `${PART}, ${CAPTION_ITEM}`,
  )) {
    mark.toggleAttribute(
      'data-active',
      (mark.dataset.part ?? mark.dataset.caption) === part.dataset.part,
    )
  }
}

/**
 * Counts a part as tried and fills the Progress bar by the number of different parts tried so far.
 *
 * @param place - Where the reader changed a control.
 */
function markTried({ stage, part }: PlaceInStage): void {
  // A part counts once, however often it is changed
  if (part.hasAttribute('data-tried')) {
    return
  }
  part.setAttribute('data-tried', '')
  const progress = stage.querySelector('progress')
  const words = stage.querySelector(TRIED_WORDS)
  // A stage without the Progress bar has nothing to fill
  if (progress === null || words === null) {
    return
  }
  progress.value = stage.querySelectorAll(`${PART}[data-tried]`).length
  words.textContent = partsTriedWords(progress.value, progress.max)
}

/**
 * Finds the stepper that a press was on: the button that was pressed, its group and the value between the buttons.
 *
 * @param target - The element that was pressed.
 * @returns The stepper, or `undefined` for a press that is no step.
 */
function stepperOf(
  target: Element,
):
  | { button: HTMLButtonElement; group: HTMLElement; value: HTMLElement }
  | undefined {
  const button = target.closest<HTMLButtonElement>(STEP_BUTTON)
  const group = button?.closest<HTMLElement>(STEPPER)
  const value = group?.querySelector('output')
  return button && group && value ? { button, group, value } : undefined
}

/**
 * Takes the step of a stepper's button: moves the value by one within the group's smallest and largest, and disables
 * the button that has reached its end.
 *
 * @param target - The element that was pressed.
 * @returns Whether the press was a step of a stepper: `false` for a press anywhere else, which changes nothing.
 */
function takeStep(target: Element): boolean {
  const stepper = stepperOf(target)
  // A press that is no step of a stepper changes nothing
  if (stepper === undefined) {
    return false
  }
  const { button, group, value } = stepper
  const smallest = Number(group.dataset.min)
  const largest = Number(group.dataset.max)
  const next = Math.min(
    largest,
    Math.max(smallest, Number(value.textContent) + Number(button.dataset.step)),
  )
  value.textContent = String(next)
  // Each button is disabled at its own end: the one that takes a step down at the smallest, the other at the largest
  for (const stepButton of group.querySelectorAll<HTMLButtonElement>(
    STEP_BUTTON,
  )) {
    stepButton.disabled =
      Number(stepButton.dataset.step) < 0 ? next <= smallest : next >= largest
  }
  // A button that has just reached its end is disabled, which would drop the keyboard's place: the other button takes it
  if (button.disabled) {
    group
      .querySelector<HTMLButtonElement>(`${STEP_BUTTON}:not([disabled])`)
      ?.focus()
  }
  return true
}

/**
 * Says whether an event comes from a mouse's pointer, the one pointer that names a part by passing over it: a finger
 * names a part by pressing it.
 *
 * @param event - A `pointerover`.
 * @returns `true` for a mouse's pointer.
 */
function isMouse(event: Event): boolean {
  return 'pointerType' in event && event.pointerType === 'mouse'
}

/**
 * Answers one event of the document if it landed in a part of the stage: a change counts the part as tried, any other
 * reach names the part, and a press on a stepper's button takes its step.
 *
 * @param event - An event of the document.
 */
function answer(event: Event): void {
  const place = placeOf(event)
  // An event outside the stage's parts is none of its business
  if (place === undefined) {
    return
  }
  // A change of a control counts the part as tried; the reader had reached it to make it
  if (event.type === 'input') {
    markTried(place)
    return
  }
  // Only a mouse's pointer names a part by passing over it
  if (event.type === 'pointerover' && !isMouse(event)) {
    return
  }
  reach(place)
  // A press on a stepper's button takes its step, and the part counts as tried
  if (event.type === 'click' && takeStep(place.target)) {
    markTried(place)
  }
}

/**
 * Makes the home page's stage answer the reader: a part that is reached by a mouse's pointer, the keyboard's focus, a
 * press or a tap is named in the caption under the parts, the stepper steps, and the Progress bar fills by the number of
 * different parts the reader has changed.
 *
 * All the state stands in the page's own marks (`data-active`, `data-tried`, the stepper's value and the bar's value),
 * and the listeners stand on the document, so that the stage that a swap of the client router brings is answered with no
 * second call, as {@link installSearchOpener} does for the field. `HomeParts.astro` calls it once per page load from its
 * bundled script, and a second call for the same document adds no second set of listeners.
 *
 * @param browserDocument - The document that holds the stage.
 * @returns A function that removes the listeners again; one that does nothing when the document had them already.
 *
 * @example
 * ```ts
 * installHomeParts(document)
 * ```
 */
export function installHomeParts(browserDocument: Document): () => void {
  // A document that listens already needs no second set of listeners
  if (documentsListening.has(browserDocument)) {
    return (): void => undefined
  }
  documentsListening.add(browserDocument)
  const listeners = new AbortController()

  // The one function answers each kind of event
  for (const type of STAGE_EVENTS) {
    browserDocument.addEventListener(type, answer, {
      signal: listeners.signal,
    })
  }

  return (): void => {
    listeners.abort()
    documentsListening.delete(browserDocument)
  }
}
