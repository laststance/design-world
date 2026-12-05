/**
 * The Tailwind classes of the receipt specimen (Paid, next step pending). Only that specimen loads this file, so a build
 * that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real button, and once pinned as plain classes on a sample of the state key, because a Tailwind
 * class has to appear whole in a source file.
 */

/** The bar across the top of the fake checkout: its title at the start and the specimen's own control at the end. */
export const BAR_CLASS =
  'flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3'

/** The specimen's own control, which runs the wait again: 40 px with a mouse, 44 px on a touch screen. */
export const RESTART_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:text-neutral-400 data-disabled:hover:bg-white/5 data-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The room the confirmation card stands in: the card in the middle, the faded checkout behind it. */
export const STAGE_CLASS =
  'relative flex min-h-[28rem] items-center justify-center px-4 py-8'

/** The faded checkout behind the card: bars where a form would be, out of the reader's reach. */
export const BACKDROP_CLASS =
  'pointer-events-none absolute inset-0 mx-auto grid max-w-3xl content-start gap-3 p-6 opacity-30'

/** One bar of the faded checkout. */
export const BACKDROP_BAR_CLASS = 'h-9 rounded-md bg-white/15'

/** The confirmation card: a dialog's surface over the faded checkout. */
export const CARD_CLASS =
  'relative z-10 flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/15 bg-neutral-900 p-6 text-center shadow-2xl shadow-black/70'

/** The round badge that holds the tick. The words say the same, so the colour is never the only sign. */
export const BADGE_CLASS =
  'grid size-12 place-items-center rounded-full bg-emerald-400 text-emerald-950'

/** The card's title. */
export const TITLE_CLASS = 'text-xl font-semibold text-neutral-50'

/** The sentence under the title. */
export const LEAD_CLASS = 'max-w-xs text-sm text-neutral-300 text-pretty'

/** The line under the button that says what the page is doing about the receipt. */
export const STATUS_CLASS = 'min-h-5 text-sm text-neutral-300'

/**
 * The card's one button. It fills its row and is 44 px tall. While the receipt is pending it is dimmed (`data-disabled`,
 * which Base UI sets) and takes no press; the press darkens it and the words give a little inside, which is why the
 * label sits in its own span.
 */
export const BUTTON_CLASS =
  'group relative inline-flex min-h-11 w-full cursor-pointer select-none items-center justify-center rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-progress data-disabled:bg-emerald-400/20 data-disabled:text-emerald-100 data-disabled:hover:bg-emerald-400/20 data-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** What is inside the button: the ring and the words, which give a little under the press where motion is welcome. */
export const BUTTON_INSIDE_CLASS =
  'inline-flex items-center justify-center gap-2 text-center motion-safe:transition-transform motion-safe:duration-150 motion-safe:[.group:active:not([data-disabled])_&]:scale-[.96]'

/** The ring that turns while the receipt is pending, and stands still for a reader who asked for less motion. */
export const RING_CLASS =
  'size-4 shrink-0 rounded-full border-2 border-emerald-100/30 border-t-emerald-100 motion-safe:animate-spin'

/** A button on a sample of the state key: the shape of the real one, for looking at. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex min-h-11 w-full select-none items-center justify-center gap-2 rounded-lg px-3 py-2 text-center text-sm font-semibold'

/** The pinned look of each state of the button, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  pending: 'bg-emerald-400/20 text-emerald-100',
  focus:
    'bg-emerald-400/20 text-emerald-100 outline-2 outline-offset-2 outline-white',
  ready: 'bg-emerald-300 text-emerald-950',
  hover: 'bg-emerald-200 text-emerald-950',
  press: 'bg-emerald-300 text-emerald-950 brightness-[.82]',
} as const

/** The ring of the sample that holds the still ring: the same ring, with no turning at all. */
export const STILL_RING_CLASS =
  'size-4 shrink-0 rounded-full border-2 border-emerald-100/30 border-t-emerald-100'
