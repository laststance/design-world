/**
 * The Tailwind classes of the clock dial specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The face is a size container (`@container`), and every length inside it is a share of its width (`cqw`), so that the
 * face on the page and the small ones of the state key are one drawing at two sizes.
 *
 * A look that follows the pointer or the keyboard (`hover:`, `focus-visible:`) is written twice on purpose: once behind
 * its own selector on the real face, and once pinned as plain classes on the sample of the state key. A Tailwind class
 * has to appear whole in a source file, so the two cannot be built from one string.
 */

/** The face: a round board as wide as its box, up to 256 px, that takes the pointer and turns a finger's scroll off. */
export const DIAL_CLASS =
  '@container relative aspect-square w-full max-w-64 cursor-pointer touch-none rounded-full border border-white/10 bg-neutral-800 select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The pinned look of a face that has the keyboard, for the state key. */
export const PINNED_DIAL_FOCUS_CLASS =
  'outline-2 outline-offset-4 outline-white'

/** A number on the face: a circle of an eighth of the face, which a hand can end on. */
export const NUMBER_CLASS =
  'absolute flex size-[12cqw] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[max(13px,6cqw)] text-neutral-100 tabular-nums hover:bg-white/10 data-closed:text-neutral-400 data-closed:line-through data-closed:hover:bg-transparent'

/** A number pinned as the pointer is over it. */
export const PINNED_NUMBER_HOVER_CLASS = 'bg-white/10'

/** The face of a number in the state key: a circle of its own, outside any face. */
export const SAMPLE_NUMBER_CLASS =
  'flex size-11 items-center justify-center rounded-full text-base text-neutral-100'

/** The hand: a point at the middle of the face that turns, with the line and the knob hung on it. */
export const HAND_CLASS =
  'pointer-events-none absolute top-1/2 left-1/2 size-0 motion-safe:transition-transform motion-safe:duration-200 data-dragging:motion-safe:transition-none'

/** The line of the hand, from the middle of the face up to the knob. */
export const HAND_LINE_CLASS =
  'absolute bottom-0 left-0 h-[39cqw] w-[0.8cqw] -translate-x-1/2 rounded-full bg-white'

/** The knob at the end of the hand: it holds the value, and a ring shows that a pointer has hold of it. */
export const KNOB_CLASS =
  'absolute left-0 flex size-[14cqw] items-center justify-center rounded-full bg-white text-[max(13px,6.4cqw)] font-semibold text-neutral-950 tabular-nums motion-safe:transition-transform motion-safe:duration-200 data-dragging:ring-4 data-dragging:ring-white/40 data-dragging:motion-safe:transition-none'

/** The dot at the middle of the face. */
export const HUB_CLASS =
  'pointer-events-none absolute top-1/2 left-1/2 size-[3cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white'

/** The two fields and the period, in a row. */
export const TIME_ROW_CLASS = 'flex flex-wrap items-center gap-2'

/**
 * A field for the hour or the minute: 64 px tall, large type. The one the face sets now (`data-active`) has a lighter
 * border and surface, and a field that holds text that is no time (`aria-invalid`) has a dashed border, in words under
 * it as well.
 */
export const FIELD_CLASS =
  'h-16 w-20 rounded-lg border border-white/20 bg-neutral-900 text-center text-4xl font-medium text-neutral-50 tabular-nums hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-active:border-white data-active:bg-neutral-800 aria-invalid:border-dashed aria-invalid:border-rose-400 motion-safe:transition-colors motion-safe:duration-150'

/** The pinned look of a field in the states of the key: the face has it, or its text is no time. */
export const PINNED_FIELD_CLASS = {
  rest: '',
  active: 'border-white bg-neutral-800',
  invalid: 'border-dashed border-rose-400',
} as const

/** The face of a field in the state key, without the field's own states. */
export const SAMPLE_FIELD_CLASS =
  'flex h-16 w-20 items-center justify-center rounded-lg border border-white/20 bg-neutral-900 text-center text-4xl font-medium text-neutral-50 tabular-nums'

/** One of the two period buttons, AM and PM: 44 px tall; the pressed one is white. */
export const PERIOD_BUTTON_CLASS =
  'h-11 w-16 rounded-lg border border-white/20 bg-neutral-900 text-sm font-semibold text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-neutral-950 aria-pressed:hover:bg-neutral-100 aria-pressed:active:bg-neutral-300 motion-safe:transition-colors motion-safe:duration-150'

/** The face of a period button in the state key. */
export const SAMPLE_PERIOD_CLASS =
  'flex h-11 w-16 items-center justify-center rounded-lg border text-sm font-semibold'

/** The pinned look of a period button, pressed or not. */
export const PINNED_PERIOD_CLASS = {
  rest: 'border-white/20 bg-neutral-900 text-neutral-100',
  pressed: 'border-white bg-white text-neutral-950',
} as const

/** The sentence that says which hours are closed, and the one that says what the last move did. */
export const NOTE_CLASS = 'text-sm text-neutral-300'

/** The sentence under a field that says what the field wants, in words. */
export const PROBLEM_CLASS = 'min-h-5 text-sm text-neutral-100'

/** The box of the state key's small faces. */
export const SAMPLE_DIAL_CLASS = 'w-36'
