/**
 * The Tailwind classes of the sending-line specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real button, and once pinned as plain classes on a sample of the state key, because a Tailwind
 * class has to appear whole in a source file.
 */

/** The page of the fake shop: one column, as wide as an order form needs. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 text-neutral-100 md:px-6'

/** The heading of the fake shop's page. */
export const HEADING_CLASS = 'text-xl font-semibold text-neutral-50'

/** The card that holds the order and its button. */
export const CARD_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900 p-4 md:p-5'

/** One line of the order: a name at the start and a price at the end. */
export const ORDER_ROW_CLASS =
  'flex items-baseline justify-between gap-4 border-b border-white/10 py-2 text-sm text-neutral-200'

/** The total line: the same row, heavier. */
export const TOTAL_ROW_CLASS =
  'flex items-baseline justify-between gap-4 pt-3 text-base font-semibold text-neutral-50'

/**
 * The order button. It fills its row and is 44 px tall. While the send runs it is dimmed (`data-disabled`, which Base
 * UI sets) and takes no press; the press darkens it and its words give a little, which is why the label sits in its own
 * span.
 */
export const ORDER_BUTTON_CLASS =
  'group relative mt-4 inline-flex min-h-11 w-full cursor-pointer select-none items-center justify-center rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-amber-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-progress data-disabled:bg-amber-300/25 data-disabled:text-amber-100 data-disabled:hover:bg-amber-300/25 data-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** What is inside the button: the words, which give a little under the press where motion is welcome. */
export const ORDER_BUTTON_INSIDE_CLASS =
  'inline-flex items-center justify-center text-center motion-safe:transition-transform motion-safe:duration-150 motion-safe:[.group:active:not([data-disabled])_&]:scale-[.96]'

/** The line under the button's end: a mark and a sentence, which keeps its room while it is empty. */
export const LINE_CLASS =
  'mt-2 flex min-h-6 items-start justify-end gap-2 text-right text-sm text-neutral-200'

/** The segmented spinner in the line: it turns only where motion is welcome. */
export const SPINNER_TURNING_CLASS =
  'mt-0.5 size-4 shrink-0 motion-safe:animate-spin'

/** The same spinner held still, for a sample of the state key. */
export const SPINNER_STILL_CLASS = 'mt-0.5 size-4 shrink-0'

/** The mark of a sent order. */
export const SENT_MARK_CLASS = 'mt-0.5 size-4 shrink-0 text-emerald-300'

/** The mark of a failed send. */
export const FAILED_MARK_CLASS = 'mt-0.5 size-4 shrink-0 text-rose-300'

/** The quiet button that starts the specimen over: 40 px with a mouse, 44 px on a touch screen. */
export const AGAIN_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The specimen's own controls under the card: how the next send ends and the way to start over. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-x-4 gap-y-3'

/** A button on a sample of the state key: the shape of the real one, for looking at. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex min-h-11 w-full select-none items-center justify-center rounded-lg px-3 py-2 text-center text-sm font-semibold'

/** The pinned look of each state of the button, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  ready: 'bg-amber-300 text-neutral-950',
  hover: 'bg-amber-200 text-neutral-950',
  focus:
    'bg-amber-300 text-neutral-950 outline-2 outline-offset-2 outline-white',
  press: 'bg-amber-300 text-neutral-950 brightness-[.82]',
  dimmed: 'bg-amber-300/25 text-amber-100',
} as const

/** The line of a sample: the same line, with no room kept above it. */
export const SAMPLE_LINE_CLASS =
  'flex min-h-6 items-start justify-end gap-2 pt-2 text-right text-sm text-neutral-200'
