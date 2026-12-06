/**
 * The Tailwind classes of the odometer specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written twice on purpose: once behind its own
 * selector on the real control, and once pinned as plain classes on the sample of the state key. A Tailwind class has
 * to appear whole in a source file, so the two cannot be built from one string. A look that a `data-` attribute holds
 * (`data-phase`, `data-disabled`) is written once: the sample carries the same attribute.
 */

/** The panel that names the odometer's state and the last sentence. It keeps room for the longest line. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The card the number stands on: a quiet panel with the label above the digits. */
export const DISPLAY_CLASS =
  'flex flex-col items-start gap-3 rounded-xl border border-white/10 bg-neutral-900/60 p-4 sm:p-6'

/** The label above the number. */
export const DISPLAY_LABEL_CLASS = 'text-sm font-medium text-neutral-300'

/**
 * The row of reels. The digits are as big as the card allows (a seven digit number still fits a phone), and their colour
 * says the way they roll: green while the number rises, rose while it falls. The words of the state say it too.
 */
export const REELS_CLASS =
  'inline-flex items-center text-4xl font-semibold text-neutral-50 data-[phase=digit-added]:text-emerald-300 data-[phase=rolling-up]:text-emerald-300 data-[phase=digit-removed]:text-rose-300 data-[phase=rolling-down]:text-rose-300 sm:text-6xl'

/**
 * One column of the number: a digit's window, when it has one its comma, and a small gap. It has no padding of its own:
 * a padding would keep its room, and show what the clip leaves in it, when the column closes to no width.
 */
export const COLUMN_CLASS = 'inline-flex items-center overflow-hidden'

/** The gap after a column, inside it, so that it opens and closes with the column. */
export const GAP_CLASS = 'block h-[1.1em] w-[round(0.1em,1px)] shrink-0'

/** The window a reel rolls in: one cell tall, with the rest of the strip clipped away. */
export const WINDOW_CLASS =
  'block h-[1.1em] overflow-hidden rounded-md bg-neutral-900 px-[round(0.08em,1px)] ring-1 ring-white/15 ring-inset'

/** The strip of cells of a reel, which moves up and down in its window. */
export const STRIP_CLASS = 'block'

/** One cell of a strip: a digit, the same width for every digit so that the number never jitters. */
export const CELL_CLASS =
  'block h-[1.1em] w-[round(0.62em,1px)] text-center leading-[1.1em] tabular-nums'

/** The comma between two groups of digits. */
export const SEPARATOR_CLASS =
  'block h-[1.1em] w-[round(0.3em,1px)] text-center leading-[1.1em] text-neutral-400'

/** The row of controls under the number. */
export const CONTROLS_CLASS =
  'flex flex-wrap items-end gap-2 max-[30rem]:[&>*]:grow'

/**
 * A button of the controls: 44 px tall, and dashed and dim while it is disabled (it stays in the tab order). Hover,
 * press and the keyboard's ring answer the pointer and the keyboard.
 */
export const CONTROL_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 data-disabled:border-dashed data-disabled:border-white/15 data-disabled:text-neutral-400 data-disabled:hover:bg-white/5 data-disabled:active:border-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The label of the number field. */
export const FIELD_LABEL_CLASS = 'mb-1 block text-xs text-neutral-300'

/** The number field: 44 px tall, with the ring of the site's controls on focus. */
export const FIELD_INPUT_CLASS =
  'h-11 w-36 rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 tabular-nums hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The pinned look of a control in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  hover: 'border-white/40 bg-white/10',
  focus: 'border-white/20 bg-white/5 outline-2 outline-offset-2 outline-white',
  press: 'border-white/70 bg-white/5',
} as const

/** The shape of a sample of a control: the button's shape without its paint, which a pinned state gives whole. */
export const SAMPLE_BUTTON_BASE_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border px-4 text-sm font-medium text-neutral-50'

/** The row of reels of a sample: big enough to see a reel half way between two digits. */
export const SAMPLE_REELS_CLASS =
  'flex w-fit items-center text-3xl font-semibold text-neutral-50'

/** The row of reels of a sample of a seven digit number, which is small enough for the key's narrow cell. */
export const SAMPLE_REELS_SMALL_CLASS =
  'flex w-fit items-center text-lg font-semibold text-neutral-50'

/** The look of a column that is half in, or half out, in a sample: see-through, as a column is while it opens or closes. */
export const SAMPLE_HALFWAY_CLASS = 'opacity-50'

/** The two digits of the reduced motion sample, with the arrow between them. */
export const SAMPLE_PAIR_CLASS = 'flex items-center gap-2 text-neutral-200'
