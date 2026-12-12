import type { CounterStatus } from './counter-model.ts'

/**
 * The Tailwind classes of the per-field limits specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why). The label, hint, error and button
 * classes it shares with the other form specimens are in `../shared/form-class-names.ts`, and the colour of a count in
 * each status is the one list of the note specimen's own class file.
 */

/** The card that holds the four boxes. */
export const CARD_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-white/10 bg-neutral-900/60 p-4 sm:p-6'

/** The card's heading, with a short bar of colour before it. */
export const CARD_HEADING_CLASS =
  'border-l-4 border-emerald-400 pl-3 text-xl font-semibold text-neutral-50'

/** The four boxes: one column on a phone, two from 640 px. */
export const FIELD_GRID_CLASS = 'grid gap-x-8 gap-y-6 sm:grid-cols-2'

/** The label line of a box: the small badge, then the label. */
export const LABEL_LINE_CLASS =
  'flex items-center gap-2 text-sm font-medium text-neutral-100'

/** The badge before a label. It is text, so the word says it as well as the colour. */
export const REQUIRED_BADGE_CLASS =
  'inline-flex shrink-0 items-center rounded bg-rose-700 px-2 py-0.5 text-xs font-semibold text-white'

/** The wrapper of a box and the example that stays inside it. */
export const BOX_WRAPPER_CLASS = 'relative'

/**
 * The example inside the box: a small line at the top, above the value. It stays when the box is filled, which a
 * placeholder does not, and it takes no press, so a press on it lands on the box.
 */
export const EXAMPLE_CLASS =
  'pointer-events-none absolute left-3 top-2 text-xs leading-4 text-neutral-300'

/** The box itself: the example's room above the value, 56 px tall, with the rose edge once the box is over its limit. */
export const BOX_CLASS =
  'min-h-14 w-full rounded-lg border border-white/25 bg-neutral-950 px-3 pb-1.5 pt-6 text-sm text-neutral-50 hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-invalid:border-rose-400 data-invalid:hover:border-rose-300 motion-safe:transition-colors motion-safe:duration-150'

/** The row under a box: the error on the left (its room is kept), the count at the right edge. */
export const UNDER_ROW_CLASS =
  'grid min-h-5 grid-cols-[minmax(0,1fr)_auto] items-start gap-3'

/**
 * The invisible copy of the error that "Overfill the boxes" brings, an icon's width in, its words painted by `content` so
 * that the page holds no second copy of the sentence: the left column under a box is as tall as that error at the width
 * the page has now (#908).
 */
export const HELD_ERROR_CLASS =
  'invisible col-start-1 row-start-1 ps-[1.375rem] text-sm [overflow-wrap:anywhere] before:content-[attr(data-held)]'

/**
 * The invisible copy of the hint, so that the room under a box keeps the hint's height when the error takes its place. It
 * breaks its lines as the hint's `p` does (`text-wrap-style: pretty`, which the specimen document gives every `p`): as a
 * span it took two lines where the hint took three in WebKit at 342px, and the buttons under the boxes rose 60px (#908).
 */
export const HELD_HINT_CLASS =
  'invisible col-start-1 row-start-1 text-sm text-pretty before:content-[attr(data-held)]'

/** The hint that stands in the error's room while the box is within its limit. */
export const HINT_CLASS = 'col-start-1 row-start-1 text-sm text-neutral-300'

/** The invisible copy of the counter as "Overfill the boxes" leaves it, which holds the width of the counter's column. */
export const HELD_COUNT_CLASS =
  'invisible col-start-1 row-start-1 whitespace-nowrap text-xs font-semibold tabular-nums before:content-[attr(data-held)]'

/** The pinned box of the state key: the shape of the real one, a div that holds no focus. */
export const SAMPLE_BOX_CLASS =
  'relative min-h-14 w-full rounded-lg border bg-neutral-950 px-3 pb-1.5 pt-6 text-sm text-neutral-50'

/** The edge of a pinned box in each status: rose when it is over, a thin white line otherwise. */
export const LIMIT_EDGE_CLASS: Record<CounterStatus, string> = {
  empty: 'border-white/25',
  under: 'border-white/25',
  near: 'border-white/25',
  at: 'border-white/25',
  over: 'border-rose-400',
}

/** The row of two small pinned boxes, side by side, that shows the limits differ. */
export const SAMPLE_PAIR_CLASS = 'grid grid-cols-2 gap-3'
