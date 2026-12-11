/**
 * The classes with which a specimen holds a state on that a reader can only reach by acting. A copy of a state held on
 * by one of them is a picture of the state beside its name (`DESIGN.md`, "Specimens: feedback, motion and states", "A
 * held-on state is a picture"), never a control: it is `inert`, so that Tab never lands on it, a press on it takes no
 * focus and a mouse walk does not mistake it for a control that answers nothing.
 *
 * The scan of `specimen-rules.test.ts`, the Tab walk of `tests/site/specimen-keyboard.spec.ts` and the pictures the
 * feedback walks leave out (`tests/site/specimen-feedback.ts`) all read this one list, so that a held copy of one state
 * is never a picture to one of them and a control to another (the review of round 3, `pr218-wd-101`: 138 files held a
 * live copy of a hover or a press while only `is-focus` was read).
 */
export const HELD_STATE_CLASSES = [
  'is-hover',
  'is-hovered',
  'is-focus',
  'is-active',
  'is-pressed',
  'is-press',
  'is-drag',
] as const

/**
 * The classes of {@link HELD_STATE_CLASSES} that hold a press on. A held press is drawn as a live press looks: the pointer
 * that presses a control also hovers it, so the picture is the hover's look under the press's shade, never rest's
 * (`DESIGN.md`, "Every control answers a mouse"; #769). The feedback walk (`tests/site/specimen-feedback.ts`) takes the
 * class off each held press and fails a press that stands nearer rest than a live press may.
 */
export const HELD_PRESS_CLASSES = [
  'is-active',
  'is-pressed',
  'is-press',
] as const satisfies readonly (typeof HELD_STATE_CLASSES)[number][]

/**
 * The class of {@link HELD_STATE_CLASSES} that holds a hover on: the feedback walk lends it to a held press in place of
 * the press, to see the hover that the specimen holds for the same control.
 */
export const HELD_HOVER_CLASS =
  'is-hover' satisfies (typeof HELD_STATE_CLASSES)[number]

/** The CSS selector that matches an element carrying any of {@link HELD_STATE_CLASSES}. */
export const HELD_STATE_SELECTOR = HELD_STATE_CLASSES.map(
  (name) => `.${name}`,
).join(', ')

/**
 * The selector of everything that is a picture and no control to a reader: what is `inert`, what stands in
 * `aria-hidden`, and a copy of a state held on by a class.
 */
export const PICTURE_SELECTOR = `[inert], [aria-hidden="true"], ${HELD_STATE_SELECTOR}`
