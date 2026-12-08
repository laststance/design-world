/**
 * The Tailwind classes of the applied filters specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The page's two columns: the rail of filters, then the row of applied filters and the results. */
export const LAYOUT_CLASS = 'grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)]'

/** The rail of filters: one fieldset for each group. */
export const RAIL_CLASS =
  'flex flex-col gap-4 rounded-lg border border-white/10 bg-neutral-900 p-4 md:self-start'

/** The name of a group of filters, drawn as the fieldset's legend. */
export const LEGEND_CLASS = 'mb-1 text-sm font-semibold text-neutral-50'

/** One option of the rail: an enclosing label of 44 px, with the check box and the value. */
export const OPTION_CLASS =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-neutral-100 hover:bg-white/5 active:bg-black/30 active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 motion-safe:ease-out'

/** The box of a check box: a square with a tick, and the ring of the site's controls on focus. */
export const CHECKBOX_CLASS =
  'relative grid size-6 shrink-0 place-items-center rounded border border-white/40 after:absolute after:-inset-[11px] after:content-[""] bg-neutral-950 text-neutral-950 hover:border-white active:brightness-[0.82] data-checked:border-sky-300 data-checked:bg-sky-300 data-checked:hover:border-sky-200 data-checked:hover:bg-sky-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,border-color,filter] motion-safe:duration-150'

/** The row of applied filters: the chips, and under them the Clear all button in a row of its own. */
export const APPLIED_ROW_CLASS = 'grid gap-2'

/** The list of chips: as tall as a chip, also while it holds none of them. */
export const CHIP_LIST_CLASS = 'flex min-h-11 flex-wrap items-center gap-2'

/**
 * One chip, which is also the button that removes its filter: 44 px tall, with the ring on focus. Hover stands under
 * the hover media query (Tailwind's `hover:`), and a press darkens the chip whatever the pointer.
 */
export const CHIP_CLASS =
  'inline-flex h-11 items-center gap-2 rounded-full border border-sky-300/60 bg-sky-950 pr-3 pl-4 text-sm text-sky-100 hover:border-sky-200 hover:bg-sky-900 active:brightness-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The cross on a chip: a picture, since the button's name says what it does. */
export const CHIP_CROSS_CLASS = 'text-base leading-none text-sky-200'

/**
 * The room of a chip that a press has just removed: the same height and shape as a chip, drawn as a faint dashed
 * outline, with the chip's width as a style. It is no control, so the point that pressed the chip's cross holds nothing to
 * press until the pointer has left the row.
 */
export const CHIP_ROOM_CLASS =
  'h-11 shrink-0 rounded-full border border-dashed border-white/15'

/** The row of the Clear all button: its own row under the chips, at their left edge. */
export const CLEAR_ROW_CLASS = 'flex'

/** The Clear all button: a separate control in a row of its own, set apart from the chips. */
export const CLEAR_ALL_CLASS =
  'inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-white/20 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,border-color,filter] motion-safe:duration-150 motion-safe:ease-out'

/** The words that stand in the row while no filter is in force: as tall as a chip. */
export const NO_FILTERS_CLASS =
  'flex min-h-11 items-center text-sm text-neutral-300'

/**
 * The count line, which a polite live region carries and the focus can land on. Its numbers change in place as a filter is
 * added or taken away, so they are tabular: the line keeps its width (the review of #218, `pr218-mi-102`).
 */
export const COUNT_CLASS =
  'mt-3 text-sm font-medium text-neutral-100 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The grid of results. */
export const RESULTS_CLASS =
  'mt-3 grid min-h-48 grid-cols-2 content-start gap-3 lg:grid-cols-3'

/** One result card. */
export const RESULT_CLASS =
  'rounded-lg border border-white/10 bg-neutral-900 p-3 text-sm'

/** The name of an item on its card. */
export const RESULT_NAME_CLASS = 'font-semibold text-neutral-50'

/** The two facts under the name. */
export const RESULT_FACTS_CLASS = 'mt-1 text-neutral-300'

/** The words and the way out that stand over the grid when nothing passes. */
export const EMPTY_CLASS =
  'mt-3 grid min-h-48 content-center justify-items-start gap-3 rounded-lg border border-dashed border-white/20 p-4 text-sm text-neutral-200'

/** The sentence under the controls that says what the last press did. */
export const MESSAGE_CLASS = 'text-sm text-neutral-300'

/** The wrapper of the state key: its four states stand two by two from 1024 px, where the shared list would stand three and one. */
export const SAMPLE_KEY_CLASS = 'lg:[&_ul]:grid-cols-2'

/** The pinned samples of the state key: a small row of chips, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-2 text-xs text-neutral-200'

/** A row of pinned chips in a sample: as tall as the live list of chips, with the same gap between them. */
export const SAMPLE_ROW_CLASS = 'flex min-h-11 flex-wrap items-center gap-2'

/**
 * One pinned chip in a sample: the live chip's box (44 px tall, round, the sky border and fill, 16px of room before its
 * words and 12px after its cross) less what the pointer and the keyboard add, since a sample is a picture.
 */
export const SAMPLE_CHIP_CLASS =
  'inline-flex h-11 items-center gap-2 rounded-full border border-sky-300/60 bg-sky-950 pr-3 pl-4 text-sm text-sky-100'

/** The pinned room of a removed chip in a sample: the live room's box (a chip's height), dashed and empty, 4 rem wide. */
export const SAMPLE_ROOM_CLASS =
  'h-11 w-16 shrink-0 rounded-full border border-dashed border-white/15'

/** The Clear all button in a sample: the live button's box, less the pointer's and the keyboard's looks. */
export const SAMPLE_CLEAR_ALL_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 px-4 text-sm font-medium text-neutral-50'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[13px] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
