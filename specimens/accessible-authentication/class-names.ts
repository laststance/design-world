/**
 * The Tailwind classes of the accessible authentication specimen. Only that specimen loads this file, so a build that
 * shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`data-paste`, `data-tone`, `aria-pressed`, `aria-invalid`) is written once: the sample carries the
 * same attribute.
 */

/** The ring the keyboard's focus draws on every control: a white outline that stands off its edge. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/**
 * The grid of the three forms: one column on a phone and a tablet, three side by side from 1280 px. Each card is as tall
 * as its own words (`items-start`), so that the shortest form is not stretched to the tallest.
 */
export const FORMS_GRID_CLASS = 'grid items-start gap-4 xl:grid-cols-3'

/** One form's card. It may shrink below its content, so that a long word never widens the page. */
export const CARD_CLASS =
  'flex min-w-0 flex-col gap-4 rounded-xl border border-white/10 bg-neutral-900/50 p-4'

/** The heading of a form. */
export const CARD_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The short line under the heading that names what the form leaves the person with. */
export const VERDICT_CLASS =
  'mt-2 inline-block rounded-full border border-white/25 px-2.5 py-0.5 text-xs font-medium text-neutral-100'

/** The label of a field. */
export const FIELD_LABEL_CLASS =
  'mb-1 block text-sm font-medium text-neutral-100'

/** A text input: 44 px tall, with the ring of the site's controls on focus and a rose border when it is invalid. */
export const INPUT_CLASS = `h-11 w-full min-w-0 rounded-md border border-white/25 bg-neutral-950 px-3 text-sm text-neutral-50 hover:border-white/50 aria-invalid:border-rose-400 ${FOCUS_RING_CLASS}`

/** The line under an input that shows the `autocomplete` token it carries. */
export const TOKEN_CLASS = 'mt-1 text-xs text-neutral-300'

/** The row of buttons under an input. */
export const ACTION_ROW_CLASS = 'mt-2 flex flex-wrap gap-2'

/** A button: 44 px tall, answered by hover and press, and drawn pressed while `aria-pressed` says so. */
export const BUTTON_CLASS = `inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] aria-pressed:border-white aria-pressed:bg-white/20 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The Sign in button: a button with a stronger border, the main action of its form. */
export const SUBMIT_BUTTON_CLASS = `inline-flex h-11 w-full items-center justify-center rounded-md border border-white/60 bg-white/15 px-4 text-sm font-semibold text-neutral-50 hover:bg-white/25 active:bg-white/5 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** A button that looks like a link, for Send a new code: underlined text, and still a 44 px target. */
export const LINK_BUTTON_CLASS = `inline-flex h-11 items-center rounded-md px-1 text-sm font-medium text-sky-300 underline underline-offset-4 hover:text-sky-200 active:text-sky-400 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The shape of a sample of a button: its shape without its paint, which a pinned state gives whole. */
export const SAMPLE_BUTTON_BASE_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border px-4 text-sm font-medium text-neutral-50'

/** The pinned look of a button in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  hover: 'border-white/40 bg-white/10',
  focus: 'border-white/20 bg-white/5 outline-2 outline-offset-2 outline-white',
  press: 'border-white/70 bg-white/5',
} as const

/**
 * The live region under a field, which says what the last paste did. The verdict (`data-paste`) gives the border and the
 * colour, and the first words of the sentence say the same, so that the colour is never the only mark.
 */
export const PASTE_NOTE_CLASS =
  'mt-2 min-h-16 rounded-md border border-white/10 px-2 py-1.5 text-xs text-neutral-200 sm:min-h-12 data-[paste=accepted]:border-emerald-400/60 data-[paste=accepted]:text-emerald-200 data-[paste=blocked]:border-dashed data-[paste=blocked]:border-rose-400 data-[paste=blocked]:text-rose-200'

/**
 * An invisible copy of one sentence a field's live region can say, in the region's own cell and box, painted from
 * `data-sentence` so that the page holds no second copy of the words: the cell is as tall as the longest sentence.
 */
export const PASTE_NOTE_ROOM_CLASS =
  'invisible col-start-1 row-start-1 mt-2 min-h-16 border px-2 py-1.5 text-xs sm:min-h-12 before:content-[attr(data-sentence)]'

/**
 * The live region of a whole form, which says what the last press of a button left it in. `data-tone` gives the border
 * and the colour of a problem, a good result and a plain notice.
 */
export const FORM_STATUS_CLASS =
  'rounded-md border border-white/10 px-2 py-1.5 text-sm text-neutral-200 data-[tone=bad]:border-dashed data-[tone=bad]:border-rose-400 data-[tone=bad]:text-rose-200 data-[tone=good]:border-emerald-400/60 data-[tone=good]:text-emerald-200 data-[tone=info]:border-sky-300/60 data-[tone=info]:text-sky-100'

/** The line that says what a browser or a password manager can do in a form. */
export const ASSIST_CLASS =
  'rounded-md bg-white/5 px-3 py-2 text-xs text-neutral-200'

/** The panel a form shows once it is signed in. It takes focus from the page when the press of Sign in makes it. */
export const SIGNED_IN_PANEL_CLASS = `flex flex-col items-start gap-3 rounded-lg border border-emerald-400/60 bg-emerald-950/40 p-3 text-sm text-emerald-100 ${FOCUS_RING_CLASS}`

/** The box that stands for the device that gets the code: a dashed card with the code in large type. */
export const DEVICE_CLASS =
  'rounded-lg border border-dashed border-white/25 px-3 py-2 text-sm text-neutral-200'

/** The code on the device, in a face whose digits are the same width. */
export const DEVICE_CODE_CLASS =
  'text-lg font-semibold tracking-widest text-neutral-50 tabular-nums'

/** The puzzle's text. */
export const PUZZLE_CLASS =
  'rounded-lg border border-white/15 bg-neutral-950 px-3 py-2 text-sm text-neutral-100'

/** A sample input in the narrow cell of the state key: the box without the ring a real input draws on focus. */
export const SAMPLE_INPUT_CLASS =
  'flex h-11 w-full items-center rounded-md border border-white/25 bg-neutral-950 px-3 text-sm text-neutral-50'
