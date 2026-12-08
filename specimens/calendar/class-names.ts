/**
 * The Tailwind classes of the calendar specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real day, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that a
 * `data-` attribute holds (today, chosen, in a range, unavailable) is written once: the sample carries the same
 * attribute.
 */

/** The shape every day shares: 40 px tall, 44 px on a device with a touch screen, as wide as its column. */
export const DAY_SHAPE_CLASS =
  'group relative flex h-10 any-pointer-coarse:h-11 w-full min-w-11 items-center justify-center rounded text-sm tabular-nums'

/**
 * The look of a day that a `data-` attribute holds, on the real button and on a sample of the state key alike. A day
 * that no pointer or key is on. Today has a ring and a heavier number; a day in a range is
 * tinted and the chosen day, or an end of a range, is filled; a closed day is dim and struck through, so that no
 * look is a colour alone.
 */
export const DAY_LOOK_CLASS =
  'text-neutral-100 data-today:font-bold data-today:ring-1 data-today:ring-inset data-today:ring-white/80 data-unavailable:text-neutral-400 data-unavailable:line-through data-in-range:bg-white/15 data-chosen:bg-neutral-100 data-chosen:text-neutral-950 data-chosen:no-underline data-chosen:hover:bg-white data-chosen:active:bg-neutral-300'

/** The day button: the shape and look above, and what the pointer and the keyboard add. */
export const DAY_CLASS = `${DAY_SHAPE_CLASS} ${DAY_LOOK_CLASS} hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150`

/**
 * The pinned look of a day in each state the pointer and the keyboard make, for the samples of the state key. Each one
 * holds the whole look beside {@link DAY_SHAPE_CLASS}, so that no two classes of one property meet on a sample.
 */
export const PINNED_DAY_CLASS = {
  rest: 'text-neutral-100',
  hover: 'bg-white/10 text-neutral-100',
  focus: 'text-neutral-100 outline-2 -outline-offset-2 outline-white',
  press: 'bg-white/20 text-neutral-100',
} as const

/** The spare row under a month of five weeks: as tall as a row of days, so that every month has the height of six. */
export const SPARE_WEEK_CLASS = 'h-10 any-pointer-coarse:h-11 p-0'

/**
 * The box a day stands in on a sample of the state key: 44 px wide, which is the live day's width on a phone and its least
 * width anywhere (the grid's seven columns share the panel, 53 px at the panel's 24rem). A day's own width is the column's
 * (`w-full`), and the key's cell is a whole line wide, so a sample with no box drew each day as a bar as wide as the cell
 * (the review of #265, `pr265-wd-102`).
 */
export const SAMPLE_DAY_BOX_CLASS = 'block w-11'

/** The three days of the range sample: three boxes of {@link SAMPLE_DAY_BOX_CLASS} side by side, with no gap, as the grid has none. */
export const SAMPLE_RANGE_CLASS = 'grid w-33 grid-cols-3'

/** A day of the month before or after, drawn for the sake of whole weeks: faint, and never a button. */
export const OUTSIDE_DAY_CLASS = `${DAY_SHAPE_CLASS} text-neutral-400`

/** The dot under a day's number that stands for its events: it turns dark on a filled day. */
export const EVENT_DOT_CLASS =
  'absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-neutral-300 group-data-chosen:bg-neutral-950'

/** The button that moves a month back or on, or goes to today: the site's quiet button at least 44 px square. */
export const NAV_BUTTON_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 min-w-11 shrink-0 items-center justify-center rounded border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The row above the grid: the arrows, the month and Today. It wraps where the panel cannot hold them in one row: the
 * widest month ("September 2026", 125 px) between the two arrows (44 px each) and Today (65 px), with 8 px between them,
 * needs 302 px, so that below it the month takes the row above and the arrows and Today stand on one row under it.
 */
export const HEADER_ROW_CLASS = 'flex flex-wrap items-center gap-2'

/**
 * The month and year above the grid. Below 302 px of panel it is the whole first row (`order-first`, `basis-full`), so
 * that the month's name never wraps onto two lines between the arrows.
 */
export const MONTH_HEADING_CLASS =
  'min-w-0 flex-1 text-center text-base font-semibold text-neutral-50 @max-[302px]:order-first @max-[302px]:basis-full'

/** The Today button: at the end of its row, whichever row it stands on. */
export const TODAY_BUTTON_CLASS = `${NAV_BUTTON_CLASS} @max-[302px]:ml-auto`

/** The grid's table: seven equal columns and no gap that a finger could fall into. */
export const GRID_CLASS = 'w-full table-fixed border-separate border-spacing-0'

/** A weekday's header cell: small, quiet text over its column. */
export const WEEKDAY_CLASS =
  'pb-1 text-center text-xs font-medium text-neutral-300'

/**
 * The panel that holds the calendar: a bordered surface with room around the grid. It is a container, so that the row
 * above the grid wraps by the width of the panel and not by the window's. A container of inline size has no width of its
 * own, so the page gives it one: a column of 24rem (`max-w-sm`) from 768 px, the whole width below.
 */
export const CALENDAR_PANEL_CLASS =
  '@container flex w-full max-w-sm flex-col gap-3 rounded-[11px] border border-white/10 bg-neutral-950 p-1.5'

/** The list of the events of the day last stood on, the words that the dots stand for. */
export const EVENT_LIST_CLASS =
  'divide-y divide-white/10 rounded-lg border border-white/10 text-sm text-neutral-100'

/** The line that says a day has no event. */
export const NO_EVENT_CLASS =
  'rounded-lg border border-dashed border-white/25 px-3 py-3 text-sm text-neutral-300'
