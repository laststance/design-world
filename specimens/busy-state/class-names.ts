/**
 * The Tailwind classes of the busy state specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The row of buttons and settings above the region. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-3'

/** A button: 44 px tall, with the ring of the site's controls on focus. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The two columns: the region, then what a screen reader says. */
export const COLUMNS_CLASS = 'grid gap-4 md:grid-cols-2'

/** The status line outside the region: it keeps room for its longest sentence. */
export const STATUS_CLASS = 'min-h-6 text-sm text-neutral-100'

/** The results region: a list that keeps room for five rows. */
export const REGION_CLASS =
  'min-h-48 list-none rounded-lg border border-white/15 bg-neutral-950 p-2 text-sm text-neutral-50'

/** One row of the region. */
export const ROW_CLASS =
  'flex min-h-9 items-center rounded px-2 py-1 even:bg-white/5'

/** The row that says the request failed. */
export const FAILURE_ROW_CLASS =
  'rounded border border-rose-300/50 px-2 py-1 text-rose-100'

/** The attribute as the page holds it, in the line under the region. */
export const ATTRIBUTE_CLASS = 'mt-2 font-mono text-xs text-sky-200'

/** The strip of what a screen reader says. It keeps room for five lines. */
export const SPOKEN_CLASS =
  'min-h-48 rounded-lg border border-sky-300/40 bg-sky-950/60 px-3 py-2 text-sm text-neutral-50'

/** The numbered list of what was said. */
export const SPOKEN_LIST_CLASS =
  'list-decimal pl-6 font-mono text-sm text-neutral-50'

/** The sentence in the strip that explains what the marking does. */
export const EXPLAIN_CLASS = 'mt-2 text-sm text-neutral-200'

/** The pinned samples of the state key: a small region, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** One line of a sample. */
export const SAMPLE_LINE_CLASS =
  'rounded border border-white/15 bg-neutral-950 px-2 py-1 font-mono'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
