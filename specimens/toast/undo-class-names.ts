/**
 * The Tailwind classes of the undo toast specimen (Toast, Undo toast with two follow-ups). Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The card: white with a thin edge and a soft shadow, as wide as 560 px at most. */
export const CARD_CLASS =
  'relative flex w-[min(30rem,100%)] flex-col gap-1 rounded-xl border border-neutral-200 bg-white px-4 py-3 pe-14 text-neutral-900 shadow-[0_8px_24px_rgb(0_0_0/0.45)]'

/** The first row: the mark and the message. */
export const MESSAGE_ROW_CLASS = 'flex items-center gap-3'

/** The green disc that holds the check: 28 px, a ground that carries white at 4.8:1. */
export const MARK_CLASS =
  'inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white'

/** The message: bold, one line when it fits. */
export const MESSAGE_CLASS = 'min-w-0 text-base font-semibold text-pretty'

/** The row of the two follow-ups: a row of their own under the message, never inside a sentence. */
export const FOLLOW_UPS_CLASS = 'flex flex-wrap items-center ps-10'

/**
 * One follow-up: blue words on white, 40 px tall with a mouse and 44 px with a finger, lit under the pointer. It has 8 px
 * at each side, so that both follow-ups and the dot between them stand in one row of the 294 px card of a phone's stage.
 */
export const FOLLOW_UP_CLASS =
  'group inline-flex min-h-10 any-pointer-coarse:min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-base font-medium text-blue-800 select-none hover:bg-blue-50 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The words of a follow-up: they give a little under the press where motion is welcome. */
export const FOLLOW_UP_WORDS_CLASS =
  'motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The dot between the two follow-ups: a drawn point, hidden from assistive technology. */
export const SEPARATOR_CLASS = 'size-1 shrink-0 rounded-full bg-neutral-500'

/** The place of the close control: the card's top-right corner. */
export const CLOSE_CORNER_CLASS = 'absolute end-1 top-1'

/** The list of workspaces. */
export const ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-neutral-900 px-4 py-2 text-sm text-neutral-100'

/** The words of the trash: a heading with room to land the focus on. */
export const TRASH_HEADING_CLASS =
  'text-base font-semibold text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/**
 * A list of workspaces (the page's and the trash's): a column of rows 8 px apart. An empty one lets go of the 8 px that
 * a row's neighbour would have had (`empty:-mb-2`), so that the page's two lists together are as tall as four rows and
 * their gaps whichever way the four are shared: a workspace that goes to the trash or comes back moves nothing under it
 * (`DESIGN.md`, "A press moves nothing under the pointer").
 */
export const LIST_CLASS = 'flex flex-col gap-2 empty:-mb-2'

/** A heading and, beside it, the words of an empty list: the heading's own line, so that the empty list adds no height. */
export const HEADING_ROW_CLASS = 'flex items-baseline gap-3'

/** The words that say a list is empty: quiet, in the line of the heading they stand beside. */
export const EMPTY_NOTE_CLASS = 'text-sm text-neutral-300'

/** The sample card of the state key: the same card, smaller. */
export const SAMPLE_CARD_CLASS =
  'flex w-full flex-col gap-1 rounded-lg border border-neutral-200 bg-white p-2 text-xs text-neutral-900'

/** The follow-ups of a sample. */
export const SAMPLE_FOLLOW_UPS_CLASS = 'flex items-center gap-1 ps-7'

/** One follow-up of a sample, shaped as the real one. */
export const SAMPLE_FOLLOW_UP_CLASS =
  'inline-flex min-h-8 items-center rounded-md px-2 text-xs font-medium text-blue-800'
