/**
 * The Tailwind classes that the three toast specimens of the found designs share (Outlined toast with a corner badge,
 * Promo card with a corner close, Undo toast with two follow-ups). Only those specimens load this file, so a build that
 * shows none of them holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/**
 * Where the toasts stand: the last block of the page, held at the foot of the area that scrolls, so that a message is
 * in sight whatever the page's length and lies over nothing it must not hide.
 */
export const TOAST_HOST_CLASS =
  'sticky bottom-4 z-10 flex flex-col items-stretch ps-1 pe-3 pt-5 pb-1'

/** The box a toast stands in: a live region that is on the page, with no height, before any words come. */
export const LIVE_BOX_CLASS = 'min-w-0'

/** The checkbox row that holds messages on screen: 44 px tall with room for its words. */
export const HOLD_ROW_CLASS =
  'inline-flex min-h-11 w-fit cursor-pointer items-center gap-3 rounded-lg pe-3 text-sm text-neutral-200 select-none'

/** The box of that row: a drawn square with a ring for the keyboard. */
export const HOLD_BOX_CLASS =
  'size-5 shrink-0 cursor-pointer accent-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The sample of a state key: a toast drawn small on the key's own ground, with room for a mark outside its corner. */
export const SAMPLE_HOST_CLASS = 'flex w-full flex-col pt-3 ps-3'

/** The text of a light toast: dark on white, large enough to read. */
export const LIGHT_TEXT_CLASS = 'text-base font-medium text-pretty'
