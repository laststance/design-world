/**
 * The Tailwind classes of the file upload specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `peer-focus-visible:`) is written twice on
 * purpose: once behind its own selector on the real button, and once pinned as plain classes on the sample of the state
 * key. A Tailwind class has to appear whole in a source file, so the two cannot be built from one string; the
 * end-to-end spec compares the colours of each sample with those of the real button in the same state. A look that a
 * `data-` attribute holds (`data-drag-over`, `data-disabled`, `data-status`, `data-fresh`) is written once: the sample
 * carries the same attribute.
 */

/** The zone: a dashed panel that lights up under dragged files and dims when the list is full. */
export const ZONE_CLASS =
  'flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-white/25 bg-neutral-900/50 px-4 py-8 text-center data-drag-over:border-solid data-drag-over:border-white data-drag-over:bg-neutral-800 data-disabled:border-white/10 data-disabled:bg-neutral-900/30 data-disabled:text-neutral-400 motion-safe:transition-colors motion-safe:duration-150'

/** What the zone says in large type: the invitation, the drag, or the full list. */
export const ZONE_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The small print of the zone: the limits and the paste keys. */
export const ZONE_HINT_CLASS = 'max-w-md text-sm text-neutral-300'

/** The shape every look of the Choose files control shares: 40 px tall, and 48 px on a device with a touch screen. */
export const CHOOSE_BASE_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-12 cursor-pointer select-none items-center justify-center rounded-md border px-4 text-sm font-medium text-neutral-50'

/**
 * The Choose files control, a label of the real file input: hover and press answer the pointer, a white outline stands
 * off it while the input has the keyboard, and a full list (`data-disabled`) dims it and keeps the pointer off it.
 */
export const CHOOSE_CLASS =
  'border-white/30 bg-white/10 hover:border-white/60 hover:bg-white/20 active:brightness-[0.82] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white data-disabled:pointer-events-none data-disabled:border-white/10 data-disabled:bg-transparent data-disabled:text-neutral-400 motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The pinned look of the control in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_CHOOSE_CLASS = {
  rest: 'border-white/30 bg-white/10',
  hover: 'border-white/60 bg-white/20',
  focus: 'border-white/30 bg-white/10 outline-2 outline-offset-2 outline-white',
  press:
    'border-white/30 bg-white/10 [@media(hover:hover)]:border-white/60 [@media(hover:hover)]:bg-white/20 brightness-[0.82]',
} as const

/** The list of rows. */
export const LIST_CLASS = 'flex flex-col gap-2'

/**
 * One row of the list. Its status (`data-status`) gives the border and the surface of a done and a refused file; the
 * New mark (`data-fresh`) gives a ring, a different property, so that a new row keeps the look of its status.
 */
export const ROW_CLASS =
  'group flex items-start gap-3 rounded-lg border border-white/10 bg-neutral-900 p-3 data-[status=done]:border-emerald-400/50 data-[status=error]:border-dashed data-[status=error]:border-rose-400 data-[status=error]:bg-rose-950/40 data-fresh:ring-2 data-fresh:ring-white/70 motion-safe:transition-shadow motion-safe:duration-150'

/** The words of a row: its name, its facts, its status line and its bar. */
export const ROW_TEXT_CLASS = 'min-w-0 flex-1'

/** A file's name: it breaks anywhere, so that a long one never widens the row. */
export const FILE_NAME_CLASS =
  'flex flex-wrap items-center gap-x-2 text-sm font-medium break-all text-neutral-50'

/** The word New beside a file added by the last add: a word, never a colour alone. */
export const NEW_WORD_CLASS =
  'rounded-sm bg-white px-1.5 text-xs font-semibold text-neutral-950'

/** The size, the type and how the file got there. */
export const FILE_FACTS_CLASS = 'mt-0.5 text-xs text-neutral-300'

/** The line that says where an upload stands, in words: the colour only adds to them. */
export const STATUS_LINE_CLASS =
  'mt-1 text-sm font-medium text-neutral-200 tabular-nums group-data-[status=done]:text-emerald-300 group-data-[status=error]:text-rose-300'

/** The bar's track. */
export const TRACK_CLASS =
  'mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-white/15'

/**
 * The bar's fill, which moves in with the percent and turns green when the upload is done: a pill as wide as the track
 * that slides in from the left (`translate`, set in `FileRow.tsx`), so that its round end stays round and the page is
 * never laid out again.
 */
export const INDICATOR_CLASS =
  'block h-full rounded-full bg-neutral-100 group-data-[status=done]:bg-emerald-400 motion-safe:transition-[translate] motion-safe:duration-300'

/** The place of the list when it holds no file: a dashed box with a sentence. */
export const EMPTY_LIST_CLASS =
  'rounded-lg border border-dashed border-white/25 px-3 py-6 text-center text-sm text-neutral-300'
