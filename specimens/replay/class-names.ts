/**
 * The Tailwind classes of the specimens whose motion plays once and has a Replay button (Arc motion and Bounce): their
 * column, their panels and their lines of words. Only those specimens load this file, so a build that shows none of them
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/**
 * The column the specimen stands in: at most 46rem wide, so that a stage never grows past the length that the three
 * decimals of a dot can place to half a pixel.
 */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-[46rem] flex-col gap-5 px-4 py-5 md:px-6'

/** A panel that holds the controls, one stage or a list. */
export const CELL_CLASS =
  'flex min-w-0 flex-col content-start gap-3 rounded-xl border border-white/10 bg-neutral-900/60 p-4'

/** The grid of stages: columns at least 18rem wide that share the room. A panel is as tall as its own words (`items-start`). */
export const GRID_CLASS =
  'grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] items-start gap-4'

/** A panel that takes the whole row of the grid. */
export const WIDE_CLASS = 'col-span-full'

/** The name of a panel. */
export const STATE_HEADING_CLASS = 'text-sm font-semibold text-neutral-200'

/** A sentence under a stage. */
export const NOTE_CLASS = 'text-sm leading-snug text-neutral-300'

/** A curve written in a line: Geist Mono, and never broken inside, so that a phone's line ends before it and not in it. */
export const CURVE_CODE_CLASS = 'font-mono whitespace-nowrap'
