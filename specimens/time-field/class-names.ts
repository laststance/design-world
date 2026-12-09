/**
 * The Tailwind classes of the Time field specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `focus-visible:`, and the press of a segment, `data-pressed:`) is
 * written twice on purpose:
 * once behind its own selector on the real segment, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string; the end-to-end spec
 * compares the colours of each sample with those of a real segment in the same state. A look that an `aria-` or
 * `data-` attribute holds (`aria-invalid`, `data-empty`, `data-disabled`) is written once: the sample carries the same
 * attribute.
 */

/** The panel the fields stand in. */
export const PANEL_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900/50 p-3 sm:p-4'

/** The grid of fields: one column on a phone, three from 768 px up. */
export const FIELDS_GRID_CLASS = 'grid gap-5 md:grid-cols-3'

/** The label above a field. */
export const LABEL_CLASS = 'mb-1.5 block text-sm font-medium text-neutral-100'

/**
 * The frame of a field: a bordered box that holds the segments. A value outside the range (`data-invalid`) turns it rose, a
 * read-only field is quieter, and a disabled one is dashed and dim.
 */
export const FIELD_CLASS =
  'inline-flex w-fit max-w-full items-center gap-1 rounded-lg border border-white/25 bg-neutral-900 p-1 data-invalid:border-rose-400 data-invalid:bg-rose-950/30 data-readonly:border-white/10 data-readonly:bg-white/[0.04] data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-transparent motion-safe:transition-colors motion-safe:duration-150'

/**
 * One segment, 44 px tall and at least 44 px wide: hover and press answer the pointer, and while it has the keyboard it is
 * white with dark text and a white outline stands off it. An empty one shows two dashes in a quieter colour, and a segment
 * of an invalid field is rose. A read-only or disabled one answers no pointer, and a disabled one is dim.
 */
export const SEGMENT_CLASS =
  'inline-flex h-11 min-w-11 cursor-text items-center justify-center rounded-md px-2 text-center text-base font-medium text-neutral-50 tabular-nums caret-transparent outline-0 select-none hover:bg-white/10 data-pressed:bg-white/20 data-pressed:text-neutral-50 focus-visible:bg-white focus-visible:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white not-focus-visible:data-empty:text-neutral-400 not-focus-visible:aria-invalid:text-rose-200 aria-readonly:cursor-default aria-readonly:hover:bg-transparent aria-readonly:data-pressed:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:data-pressed:bg-transparent motion-safe:transition-colors motion-safe:duration-150'

/** The colon between the hour and the minute. */
export const COLON_CLASS = 'px-0.5 text-base font-medium text-neutral-300'

/** The sentence under a field that says what the field is for. */
export const HINT_CLASS = 'mt-1.5 text-xs text-neutral-300'

/** The sentence that says why a time cannot be used: in words, the colour only adds to them. */
export const ERROR_CLASS = 'mt-1.5 text-sm font-medium text-rose-300'

/** The row of controls under the fields: the clock switch and the buttons that fill the field. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-x-5 gap-y-3'

/** The row of buttons that fill the field. */
export const BUTTONS_CLASS = 'flex flex-wrap gap-2 max-[30rem]:[&>*]:grow'

/** A button with words, 44 px tall. */
export const TEXT_BUTTON_CLASS =
  'inline-flex min-h-11 shrink-0 cursor-default items-center justify-center rounded-md border border-white/20 bg-white/5 px-3 text-sm font-medium text-neutral-100 select-none hover:border-white/50 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The switch's frame: a label that holds the switch and its words, 44 px tall. */
export const SWITCH_LABEL_CLASS =
  'inline-flex min-h-11 cursor-default items-center gap-3 text-sm font-medium text-neutral-100'

/**
 * The switch, 44 px tall and 64 px wide so that a finger has a target; the track and the thumb are drawn inside it. The
 * switch shows a white outline while it has the keyboard.
 */
export const SWITCH_CLASS =
  'group inline-flex h-11 w-16 shrink-0 cursor-default items-center justify-center rounded-md outline-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The switch's track: grey while it is off and white while it is on. */
export const SWITCH_TRACK_CLASS =
  'flex h-7 w-12 items-center rounded-full border border-white/30 bg-neutral-800 px-0.5 group-hover:border-white/60 group-active:brightness-[0.82] group-data-checked:border-white group-data-checked:bg-white motion-safe:transition-colors motion-safe:duration-150'

/** The switch's thumb: slides to the right while the switch is on. */
export const SWITCH_THUMB_CLASS =
  'block size-5 rounded-full bg-white group-data-checked:translate-x-5 group-data-checked:bg-neutral-950 motion-safe:transition-transform motion-safe:duration-150'

/** The line that writes the value a form would send. */
export const VALUE_LINE_CLASS = 'text-sm text-neutral-200'

/**
 * The value itself, in a fixed-width face: Geist Mono, which the page serves, named first, since `font-mono` would be
 * the machine's own face, whose height changes the line it stands in by a pixel. Its line height is 0, so that its
 * face never makes the line taller than the line's own.
 */
export const VALUE_CODE_CLASS =
  '[font-family:Geist_Mono,ui-monospace,monospace] leading-[0] text-neutral-50'

/** The list of keys: two columns from 640 px up, with an odd last key filling its row so none stands alone. */
export const KEYS_LIST_CLASS =
  'grid gap-x-6 gap-y-1.5 text-sm text-neutral-200 sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2'

/** The name of a key in the list: inline-block so its padding and border stay inside the row's line box, and align-top so its vertical place never depends on baseline rounding across machines. */
export const KEY_NAME_CLASS =
  'inline-block rounded-sm border border-white/20 bg-neutral-800 px-1.5 py-0.5 align-top [font-family:Geist_Mono,ui-monospace,monospace] text-xs leading-tight text-neutral-50'

/** A sample of a field on the state key: the frame without its paint, which the state gives. */
export const SAMPLE_FIELD_CLASS =
  'inline-flex w-fit items-center gap-1 rounded-xl border p-1'

/** The pinned look of a sample field in each state a whole field can be in. */
export const PINNED_FIELD_CLASS = {
  rest: 'border-white/25 bg-neutral-900',
  invalid: 'border-rose-400 bg-rose-950/30',
  readonly: 'border-white/10 bg-white/[0.04]',
  disabled: 'border-dashed border-white/15 bg-transparent',
} as const

/** A segment of a sample: the real segment's shape at a smaller size, without its paint. */
export const SAMPLE_SEGMENT_CLASS =
  'inline-flex h-9 min-w-8 items-center justify-center rounded-md px-1 text-sm font-medium tabular-nums'

/** The pinned look of a sample segment in each state the pointer and the keyboard make, and in the states of its text. */
export const PINNED_SEGMENT_CLASS = {
  rest: 'text-neutral-50',
  hover: 'bg-white/10 text-neutral-50',
  press: 'bg-white/20 text-neutral-50',
  focus: 'bg-white text-neutral-950 outline-2 outline-offset-1 outline-white',
  empty: 'text-neutral-400',
  invalid: 'text-rose-200',
  disabled: 'text-neutral-400',
} as const

/** The colon of a sample. */
export const SAMPLE_COLON_CLASS = 'text-sm font-medium text-neutral-300'
