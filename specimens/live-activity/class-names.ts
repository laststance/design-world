/**
 * The Tailwind classes the live activity layouts share. Only those specimens load this file, so a build that shows none
 * of them holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** A round 44 px control of the bar: a panel button or the stop. */
export const ROUND_BUTTON_CLASS =
  'relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-transparent text-neutral-100 hover:bg-white/15 active:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The stop control drawn as a red disc. */
export const STOP_DISC_CLASS =
  'relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-red-600 text-white hover:bg-red-700 active:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A pill-shaped control of the bar, 44 px high. */
export const PILL_BUTTON_CLASS =
  'relative inline-flex min-h-11 min-w-36 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A labelled button of an opened panel: an icon and its name, 44 px high. */
export const LABELLED_BUTTON_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-medium text-neutral-50 hover:bg-white/20 active:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-sky-300 aria-pressed:bg-sky-900 aria-pressed:hover:bg-sky-800 aria-pressed:active:bg-sky-700 motion-safe:transition-colors motion-safe:duration-150'

/** The row of the bar: the three panel buttons and the macro's own part. */
export const BAR_ROW_CLASS =
  'flex min-w-0 flex-wrap items-center justify-end gap-1.5'
