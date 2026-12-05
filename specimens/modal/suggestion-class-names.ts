/**
 * The Tailwind classes of the suggestion card specimen (Modal, Suggestion card with yes and no). Only that specimen
 * loads this file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says
 * why).
 */

/** The layer behind the card: a light dim and a blur where the browser can, so that the calendar stays recognisable. */
export const SOFT_BACKDROP_CLASS =
  'fixed inset-0 bg-neutral-950/50 supports-[backdrop-filter]:bg-neutral-950/30 supports-[backdrop-filter]:backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/** The card: a frosted ground (solid where the browser cannot blur), soft corners, as wide as 620 px. */
export const CARD_CLASS =
  'fixed top-1/2 left-1/2 w-[min(38.75rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-white/25 bg-neutral-800 p-5 pe-14 text-neutral-50 shadow-[0_24px_64px_rgb(0_0_0/0.5)] outline-none supports-[backdrop-filter]:bg-neutral-800/60 supports-[backdrop-filter]:backdrop-blur-2xl data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200 md:p-6 md:pe-16'

/** The question row: the sparkle at the start and the words beside it. */
export const QUESTION_ROW_CLASS = 'flex items-start gap-3'

/** The question: 20 px at a phone's width and 24 px from 768 px, the one thing the card says. */
export const QUESTION_CLASS =
  'min-w-0 text-xl font-medium text-pretty md:text-2xl md:leading-8'

/** The row of the two answers: two columns of one width, so that neither answer is the bigger. */
export const ANSWERS_CLASS = 'mt-5 grid grid-cols-2 gap-3'

/**
 * One answer. Yes and No share this class on purpose, so that either is a full reply and neither stands out: 48 px tall,
 * a soft ground, the press as a shade.
 */
export const ANSWER_CLASS =
  'group relative inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 text-base font-semibold text-neutral-50 select-none hover:bg-white/20 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The place of the close control: the card's top-right corner. */
export const CLOSE_CORNER_CLASS = 'absolute end-2 top-2'

/** The tiles of the calendar behind the card: two columns on a phone, four from 640 px. */
export const TILES_CLASS = 'grid grid-cols-2 gap-2 sm:grid-cols-4'

/** One tile of the calendar: a bright ground with dark words, tall enough to read as a block of time. */
export const TILE_CLASS =
  'flex min-h-20 flex-col justify-between rounded-xl p-3 text-sm font-medium text-neutral-950'

/** The sample of the state key: a small frosted card, on the key's own ground. */
export const SAMPLE_CARD_CLASS =
  'flex w-full flex-col gap-2 rounded-xl border border-white/25 bg-neutral-800 p-2 text-xs text-neutral-100'

/** The answers of a sample: two columns of one width. */
export const SAMPLE_ANSWERS_CLASS = 'grid grid-cols-2 gap-2'

/** One answer of a sample, shaped as the real one. */
export const SAMPLE_ANSWER_CLASS =
  'inline-flex min-h-8 items-center justify-center rounded-lg border border-white/20 font-semibold'
