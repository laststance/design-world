/**
 * The Tailwind classes of the busy state specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The row of buttons and settings above the region. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-3'

/** A button: 44 px tall, with the ring of the site's controls on focus, a shade when pressed and a give of 4 per cent. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,border-color,scale] motion-safe:duration-150 motion-safe:active:scale-[0.96]'

/** The two columns: the region, then what a screen reader says. */
export const COLUMNS_CLASS = 'grid gap-4 md:grid-cols-2'

/** The status line outside the region: it keeps room for its longest sentence. */
export const STATUS_CLASS = 'min-h-6 text-sm text-neutral-100'

/**
 * The results region: a list that keeps room for five rows, which is 198 px (five rows of 36 px, the region's padding of
 * 8 px above and below, and its border of 1 px each side), before the first load, while the rows arrive and after them.
 * The line below it never moves, whatever the request does.
 */
export const REGION_CLASS =
  'min-h-[198px] list-none rounded-lg border border-white/15 bg-neutral-950 p-2 text-sm text-neutral-50'

/** What the frame says before the first load: the name of the list, in words, inside the box. */
export const EMPTY_CLASS = 'px-2 py-1 text-neutral-200'

/** The room one row takes, finished or still to come: the same 36 px, so that a row arriving moves nothing. */
export const ROW_BOX_CLASS =
  'flex min-h-9 items-center rounded px-2 py-1 even:bg-white/5'

/** One row of the region. A row that arrives fades in over 200 ms for a reader who allows motion. */
export const ROW_CLASS = `${ROW_BOX_CLASS} starting:opacity-0 motion-safe:transition-opacity motion-safe:duration-200`

/** A row still to come: the room of a row with a bar where its words will stand. It is a picture, not a row. */
export const SKELETON_ROW_CLASS = ROW_BOX_CLASS

/**
 * The bar of a skeleton row, as it stands still: the difference from a finished list that every reader sees, a reader
 * who asked for less motion too. Its width is a share of the row, a different one for each row.
 */
export const SKELETON_BAR_CLASS = 'h-3 rounded-full bg-white/25'

/** What the live bars add for a reader who allows motion: a slow pulse for as long as the rows are on their way. */
export const SKELETON_PULSE_CLASS = 'motion-safe:animate-pulse'

/** The width of the bar of each row still to come, by the row's place. */
export const SKELETON_BAR_WIDTHS: readonly string[] = [
  'w-2/5',
  'w-1/2',
  'w-3/5',
  'w-1/2',
  'w-2/5',
]

/** The row that says the request failed. */
export const FAILURE_ROW_CLASS =
  'rounded border border-rose-300/50 px-2 py-1 text-rose-100'

/** The attribute as the page holds it, in the line under the region. */
export const ATTRIBUTE_CLASS = 'mt-2 font-mono text-xs text-sky-200'

/**
 * The strip of what a screen reader says. It keeps room for the tallest thing it says, 206 px: its title of 20 px, five
 * lines of 20 px and the sentence of three lines under them (68 px), with 16 px of padding and 2 px of border. It never
 * grows while the lines arrive, so that the key under it does not move.
 */
export const SPOKEN_CLASS =
  'min-h-[206px] rounded-lg border border-sky-300/40 bg-sky-950/60 px-3 py-2 text-sm text-neutral-50'

/** The numbered list of what was said. */
export const SPOKEN_LIST_CLASS =
  'list-decimal pl-6 font-mono text-[13px] leading-5 text-neutral-50'

/** The sentence in the strip that explains what the marking does. */
export const EXPLAIN_CLASS = 'mt-2 text-sm text-neutral-200'

/**
 * The key's list in two columns from 768 px and one below it. The shared key stands three in a row from 1024 px, which
 * leaves the fourth of four states alone in its row (3 + 1); two and two keep each card as wide as its sample and its
 * words need.
 */
export const KEY_TWO_COLUMNS_CLASS = 'lg:[&_ul]:grid-cols-2'

/** The pinned samples of the state key: a small region, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/**
 * The region of a sample: the live region's box ({@link REGION_CLASS}) with its list, its border and its padding, less the
 * room it keeps for five rows, since a sample holds the rows its state has. Its rows are the live rows' (Albert Sans, 36 px,
 * every other one shaded), not boxes of code.
 */
export const SAMPLE_REGION_CLASS =
  'list-none rounded-lg border border-white/15 bg-neutral-950 p-2 text-sm text-neutral-50'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[13px] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
