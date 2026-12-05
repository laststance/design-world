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
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-neutral-100 hover:bg-white/5'

/** The box of a check box: a square with a tick, and the ring of the site's controls on focus. */
export const CHECKBOX_CLASS =
  'relative grid size-6 shrink-0 place-items-center rounded border border-white/40 after:absolute after:-inset-[11px] after:content-[""] bg-neutral-950 text-neutral-950 data-checked:border-sky-300 data-checked:bg-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The row of applied filters: it keeps the height of a chip, so that the results do not slide when it empties. */
export const APPLIED_ROW_CLASS = 'flex min-h-11 flex-wrap items-center gap-2'

/** The list of chips. */
export const CHIP_LIST_CLASS = 'flex flex-wrap items-center gap-2'

/** One chip, which is also the button that removes its filter: 44 px tall, with the ring on focus. */
export const CHIP_CLASS =
  'inline-flex h-11 items-center gap-2 rounded-full border border-sky-300/60 bg-sky-950 pr-3 pl-4 text-sm text-sky-100 hover:border-sky-200 hover:bg-sky-900 active:bg-sky-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The cross on a chip: a picture, since the button's name says what it does. */
export const CHIP_CROSS_CLASS = 'text-base leading-none text-sky-200'

/** The Clear all button: a separate control at the end of the row, set apart from the chips. */
export const CLEAR_ALL_CLASS =
  'ml-2 inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The words that stand in the row while no filter is in force. */
export const NO_FILTERS_CLASS = 'text-sm text-neutral-300'

/** The count line, which a polite live region carries and the focus can land on. */
export const COUNT_CLASS =
  'mt-3 text-sm font-medium text-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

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

/** The pinned samples of the state key: a small row of chips, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-2 text-xs text-neutral-200'

/** A row of pinned chips in a sample. */
export const SAMPLE_ROW_CLASS = 'flex min-h-8 flex-wrap items-center gap-1.5'

/** One pinned chip in a sample. */
export const SAMPLE_CHIP_CLASS =
  'rounded-full border border-sky-300/60 bg-sky-950 px-2.5 py-1 text-sky-100'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
