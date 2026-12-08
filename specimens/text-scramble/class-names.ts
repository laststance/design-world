/**
 * The Tailwind classes of the Text scramble specimen that no other specimen shares. Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why). The
 * page, the controls and the pinned looks of a control are in `../shared/transport-class-names.ts`, which the other two
 * specimens of text that moves by itself load as well.
 *
 * The look of the picker's radio is written twice on purpose: once behind its own selector (`hover:`, `data-checked:`,
 * `focus-visible:`) on the real radio, and once pinned as plain classes on the sample of the state key. Every movement
 * sits behind `motion-safe:`, which is the `prefers-reduced-motion: no-preference` media query.
 */

/** The block the line stands in. */
export const HERO_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900/50 px-5 py-8 md:px-8 md:py-12'

/**
 * The line: large, in a face whose letters are all one width, so that the churn never changes the width of the line. It
 * wraps between letters rather than leave the screen.
 */
export const LINE_CLASS =
  'font-mono text-3xl leading-tight font-semibold text-neutral-50 sm:text-5xl'

/** The same line on a sample of the state key. */
export const SAMPLE_LINE_CLASS =
  'font-mono text-[13px] leading-tight font-semibold text-neutral-50'

/** The letters of the line, side by side, wrapping where the line is too long for the screen. */
export const CELLS_CLASS = 'flex flex-wrap'

/**
 * One letter of the line, one character wide. A letter that has not settled (`data-settled="false"`) is dim and a
 * settled one is bright, so that the churn that is still going is told from the text that is already there.
 */
export const CELL_CLASS =
  'inline-block w-[0.6em] text-center whitespace-pre data-[settled=false]:text-neutral-500'

/** The group of phrases the reader picks one from. */
export const PICKER_CLASS = 'flex flex-wrap items-center gap-2'

/** The small label of the picker. */
export const PICKER_LABEL_CLASS = 'text-xs font-medium text-neutral-300'

/** One phrase of the picker: a pill 44 px tall, white once chosen. */
export const RADIO_CLASS =
  'inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100 select-none hover:border-white/50 hover:bg-white/15 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-checked:border-white data-checked:bg-white data-checked:text-neutral-950 data-checked:hover:bg-neutral-200 data-checked:active:bg-neutral-400 motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The pinned look of a phrase on the picker's sample, by whether it is chosen. */
export const PINNED_RADIO_CLASS = {
  unchecked: 'border-white/20 bg-white/5 text-neutral-100',
  checked: 'border-white bg-white text-neutral-950',
} as const

/** A phrase on a sample of the state key: smaller than a real one, which a sample is not for pressing. */
export const SAMPLE_RADIO_BASE_CLASS =
  'inline-flex h-7 items-center justify-center rounded-md border px-2 text-xs font-medium'

/** A sample of the line's block, a small copy of the real one. */
export const SAMPLE_HERO_CLASS =
  'flex flex-col gap-2 rounded-lg border border-white/10 bg-neutral-900/50 p-2'
