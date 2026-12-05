/**
 * The Tailwind classes of the Fitts's law specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written twice on purpose: once behind its own
 * selector on the real control, and once pinned as plain classes on the sample of the state key. A Tailwind class has
 * to appear whole in a source file, so the two cannot be built from one string.
 */

/** The panel that names the state and says what to do next. It keeps room for its longest sentence. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The board and the results side by side from 1024 px up, one over the other below. */
export const LAYOUT_CLASS =
  'grid gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start'

/** The board: a square, so that a size and a distance in board units look the same on every window width. */
export const BOARD_CLASS =
  'relative aspect-square w-full max-w-[26rem] touch-manipulation overflow-hidden rounded-xl border border-white/15 bg-neutral-900 select-none'

/** The dashed line from Start to the target, which shows the distance the law is about. */
export const GUIDE_LINE_CLASS = 'text-white/35'

/**
 * The Start button: a disc, white while it can be pressed. While a target is on show it is dashed and dim, and it
 * stays in the tab order.
 */
export const START_BUTTON_CLASS =
  'absolute grid aspect-square -translate-x-1/2 -translate-y-1/2 touch-manipulation place-items-center rounded-full border border-white/30 bg-neutral-100 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 aria-disabled:border-dashed aria-disabled:border-white/25 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The target: the highlighted square the reader presses. */
export const TARGET_CLASS =
  'absolute grid aspect-square -translate-x-1/2 -translate-y-1/2 touch-manipulation place-items-center rounded-lg border-2 border-white bg-amber-300 text-xs font-bold text-neutral-950 hover:bg-amber-200 active:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The cross that marks where a press missed the target. */
export const MISS_MARK_CLASS =
  'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-2xl leading-none font-bold text-rose-300'

/** The words on the board while it is empty: where the target will come from. */
export const BOARD_HINT_CLASS =
  'pointer-events-none absolute inset-x-0 top-3 text-center text-xs text-neutral-400'

/** A button of the controls under the board: 44 px tall. */
export const CONTROL_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The table of mean times: full width, with the first column for the sizes. */
export const TABLE_CLASS = 'w-full table-fixed border-collapse text-sm'

/** The caption of a table. */
export const TABLE_CAPTION_CLASS =
  'pb-2 text-left text-sm font-semibold text-neutral-50'

/** A column heading. */
export const TABLE_HEAD_CLASS =
  'border-b border-white/15 px-2 py-1 text-left text-xs font-medium text-neutral-300'

/** A row heading, which names a size. */
export const TABLE_ROW_HEAD_CLASS =
  'border-b border-white/10 px-2 py-2 text-left text-xs font-medium text-neutral-300'

/** One cell: a time, and under it the bits and the count. */
export const TABLE_CELL_CLASS =
  'border-b border-white/10 px-2 py-2 align-top tabular-nums text-neutral-100'

/** The small line under a time. */
export const TABLE_META_CLASS = 'block text-xs text-neutral-400'

/** The running list of presses. */
export const PRESS_LIST_CLASS = 'flex flex-col gap-1 text-sm text-neutral-200'

/** The pinned look of a button in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  hover: 'border-white/30 bg-white text-neutral-950',
  focus:
    'border-white/30 bg-neutral-100 text-neutral-950 outline-2 outline-offset-2 outline-white',
  press: 'border-white/30 bg-neutral-300 text-neutral-950',
  disabled: 'border-dashed border-white/25 bg-transparent text-neutral-400',
} as const

/** The shape of a sample of the Start button: its shape without its paint, which a pinned state gives whole. */
export const SAMPLE_START_CLASS =
  'inline-grid size-14 place-items-center rounded-full border text-sm font-semibold'

/** The small board of a sample: a square the size of a thumbnail. */
export const SAMPLE_BOARD_CLASS =
  'relative block aspect-square w-32 overflow-hidden rounded-lg border border-white/15 bg-neutral-900 text-xs text-neutral-200'

/** The target in a sample: the amber square, drawn in the sample's own units. */
export const SAMPLE_TARGET_CLASS =
  'absolute -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-white bg-amber-300'

/** The Start disc in a sample. */
export const SAMPLE_DISC_CLASS =
  'absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-neutral-100'

/** A line of words in the middle of a sample board. */
export const SAMPLE_WORDS_CLASS =
  'absolute inset-x-1 top-1/2 -translate-y-1/2 text-center leading-tight'
