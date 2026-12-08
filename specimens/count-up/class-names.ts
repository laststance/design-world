/**
 * The Tailwind classes of the count-up specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The page of the specimen: a centred column of up to 72 rem that leaves a 16 px margin at 390 px. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-6xl shrink-0 flex-col gap-6 px-4 py-6 text-neutral-100 md:px-6'

/**
 * The width of the live part of the page: the heading, the thing itself and its controls stay a readable column, while
 * the key of the states under them takes the whole page, which its three columns need.
 */
export const LIVE_CLASS = 'w-full max-w-3xl'

/** The group of statistics: one column at 390 px, two from 640 px up. */
export const GRID_CLASS = 'grid gap-3 sm:grid-cols-2'

/** One statistic's card: its figure above its label (the label comes first in the page's order, so a screen reader hears it first). */
export const CARD_CLASS =
  'flex flex-col-reverse gap-1 rounded-xl border border-white/10 bg-neutral-900 p-4'

/** The label under a figure. */
export const LABEL_CLASS = 'text-sm text-neutral-300'

/**
 * A figure: large type with digits of one width (`tabular-nums`), so that a number on its way never makes its card
 * wider or narrower.
 */
export const FIGURE_CLASS =
  'inline-grid text-4xl font-semibold text-neutral-50 tabular-nums'

/** The line of the figure that is on the way: it shares the figure's one cell with the total that holds the room. */
export const COUNTING_DIGITS_CLASS = 'col-start-1 row-start-1'

/** The invisible total that keeps the figure's width from the first frame to the last. */
export const ROOM_CLASS = 'invisible col-start-1 row-start-1'

/** The word that names where the count stands, beside the Replay control: it is a hint for the eye, not for a screen reader. */
export const PHASE_WORD_CLASS = 'text-sm text-neutral-300'

/** The pinned look of the Replay control while it is pressed, for the sample of the state key. */
export const PRESSED_BUTTON_CLASS =
  'relative inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-white/40 bg-white/20 px-3 text-sm font-medium text-neutral-100'

/** A sample figure in the state key: the same large digits, a little smaller. */
export const SAMPLE_FIGURE_CLASS =
  'text-2xl font-semibold text-neutral-50 tabular-nums'
