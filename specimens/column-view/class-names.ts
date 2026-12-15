/**
 * The class lists of the column view: the live view and the key's samples draw from the same lists, so that a sample
 * looks like the live part in the same state (`DESIGN.md`, "State key").
 */

/** The box around the strip, which holds the fades over the strip's edges. */
export const STRIP_FRAME_CLASS = 'relative'

/**
 * The strip that holds the columns side by side and scrolls sideways when the path outgrows it, as tall as its longest
 * column, so that a choice never moves what stands under it. It takes no Tab of its own (`tabIndex={-1}` on the element):
 * Firefox makes a scrolling box a Tab stop, and the view is one stop, the row that holds the roving tabindex. Its inline
 * scroll padding is as wide as its fade, so that a browser that brings a row into view stops it clear of the fade, not
 * at the document's 64px (the `!` outranks that rule, as the data grid's `scroll-pt-0!` does).
 */
export const STRIP_CLASS =
  'relative flex min-h-48 scroll-px-4! overflow-x-auto overflow-y-hidden rounded-xl border border-white/15 bg-neutral-950'

/** The fade over the strip's start, drawn while columns lie past it: it takes no press. */
export const START_FADE_CLASS =
  'pointer-events-none absolute inset-y-px left-px w-4 rounded-l-[11px] bg-linear-to-r from-neutral-950 to-transparent opacity-0 data-shown:opacity-100 motion-safe:transition-opacity motion-safe:duration-150'

/** The fade over the strip's end, drawn while columns lie past it: it takes no press. */
export const END_FADE_CLASS =
  'pointer-events-none absolute inset-y-px right-px w-4 rounded-r-[11px] bg-linear-to-l from-neutral-950 to-transparent opacity-0 data-shown:opacity-100 motion-safe:transition-opacity motion-safe:duration-150'

/** One column: one width at every window, so that a long name ends in an ellipsis and never widens it (check 4). */
export const COLUMN_CLASS =
  'flex w-36 shrink-0 flex-col gap-0.5 border-r border-white/10 p-1 last:border-r-0'

/**
 * A row of a column: 44px tall for a finger, its name cut with an ellipsis, a chevron or the word Locked at its end with
 * 2px less room on that side. Its look comes from `data-chosen`: `path` for the chosen row of a column the focus is not
 * in, `active` for the chosen row of the focused column; each answers a mouse with a lighter hover and a darker press.
 */
export const ROW_CLASS =
  'relative flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md py-1 pr-2.5 pl-3 text-left text-sm text-neutral-100 select-none hover:bg-white/10 active:brightness-[0.82] data-[chosen=path]:bg-neutral-800 data-[chosen=path]:font-semibold data-[chosen=path]:shadow-[inset_3px_0_0_var(--color-neutral-400)] data-[chosen=path]:hover:bg-neutral-700 data-[chosen=path]:active:bg-neutral-900 data-[chosen=active]:bg-sky-900 data-[chosen=active]:font-semibold data-[chosen=active]:text-white data-[chosen=active]:shadow-[inset_3px_0_0_var(--color-sky-300)] data-[chosen=active]:hover:bg-sky-800 data-[chosen=active]:active:bg-sky-950 aria-disabled:cursor-not-allowed aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:brightness-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,box-shadow,filter] motion-safe:duration-150'

/** The looks a sample's row is held in, which the live row takes from the pointer and the keyboard. */
export const HELD_ROW_CLASS = {
  hover: 'bg-white/10',
  focus: 'outline-2 -outline-offset-2 outline-white',
  press: 'bg-white/10 brightness-[0.82]',
} as const

/** A row's name: one line, with an ellipsis where the column is too narrow for it. */
export const ROW_NAME_CLASS = 'min-w-0 flex-1 truncate'

/** The chevron at the end of a folder's row, which says that choosing it opens a column. */
export const ROW_CHEVRON_CLASS = 'size-3.5 shrink-0 text-neutral-300'

/** The word at the end of a locked row. */
export const LOCKED_WORD_CLASS =
  'shrink-0 text-[13px] font-semibold tracking-wide text-neutral-300 uppercase'

/** The words of a column that holds no row: an empty folder, or one whose rows are on their way. */
export const COLUMN_NOTE_CLASS =
  'flex items-center gap-2 px-2 py-3 text-sm text-neutral-300'

/** The spinner of a column whose rows are on their way, as the key's sample holds it still. */
export const SPINNER_CLASS =
  'size-4 shrink-0 rounded-full border-2 border-neutral-600 border-t-sky-300'

/** The live spinner: it turns only where motion is welcome. */
export const TURNING_SPINNER_CLASS = `${SPINNER_CLASS} motion-safe:animate-spin`

/** The preview of a chosen file, the last column. */
export const PREVIEW_CLASS = 'flex flex-col gap-1 px-2 py-3 text-sm'

/** The strip of a sample of the key: the live strip's frame, with no scroll of its own, since a sample is a picture. */
export const SAMPLE_STRIP_CLASS =
  'flex overflow-hidden rounded-xl border border-white/15 bg-neutral-950'

/**
 * The strip of the key's deep path sample: its columns stand at its end, so that the newest is whole and the earliest is
 * cut at its start only where the strip has no room for all, as the live strip scrolls.
 */
export const DEEP_SAMPLE_CLASS = `${SAMPLE_STRIP_CLASS} justify-end`
