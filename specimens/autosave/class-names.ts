/**
 * The Tailwind classes of the autosave specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The note's box: a text area the size of a short note, with the ring of the site's controls on focus. */
export const NOTE_CLASS =
  'min-h-36 w-full resize-y rounded-lg border border-white/20 bg-neutral-950 p-3 text-base text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The label above the note's box. */
export const NOTE_LABEL_CLASS =
  'mb-1 block text-sm font-semibold text-neutral-50'

/** The bar under the box: the status line, then the connection switch and Retry. */
export const BAR_CLASS =
  'mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2'

/** The status line: a dot that is a shape and not a colour alone, then the words. It keeps room for its longest sentence. */
export const STATUS_CLASS =
  'flex min-h-11 flex-1 items-center gap-2 text-sm text-neutral-100'

/** The dot in front of the status line: a different shape for each state. */
export const DOT_CLASS = 'inline-block size-3 shrink-0 border-2 border-current'

/** The shape of the dot for each state, so that no state is told by its colour alone: a disc, a square, a pulsing ring, a diamond. */
export const DOT_SHAPE_CLASS = {
  saved: 'rounded-full bg-current',
  unsaved: 'rounded-none',
  saving: 'rounded-full motion-safe:animate-pulse',
  failed: 'rotate-45 bg-current',
} satisfies Record<'saved' | 'unsaved' | 'saving' | 'failed', string>

/** A button: 44 px tall, with the ring of the site's controls on focus. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The panel of the facts under the bar: the version and the words the last save kept. */
export const FACTS_CLASS =
  'mt-3 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-neutral-900 p-3 text-sm'

/** The name of a fact. */
export const FACT_NAME_CLASS = 'text-neutral-300'

/** The value of a fact. */
export const FACT_VALUE_CLASS =
  'font-mono text-neutral-50 [overflow-wrap:anywhere]'

/** The pinned samples of the state key: a small status line, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
