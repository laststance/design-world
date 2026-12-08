/**
 * The Tailwind classes of the undo toast specimen (Toast, Undo toast with two follow-ups). Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/**
 * The card: white with a thin edge and a soft shadow, as wide as 480 px at most. A toast that comes fades and rises in
 * (`data-phase="entering"`), and one that goes fades and sinks out over the one that replaces it (`data-phase="leaving"`),
 * in 200ms where motion is welcome and at once for a reader who asked for less (`DESIGN.md`, "A part that arrives and a
 * part that leaves cross-fade").
 */
export const CARD_CLASS =
  'relative flex w-[min(30rem,100%)] flex-col gap-1 rounded-xl border border-neutral-200 bg-white px-4 py-3 pe-14 text-neutral-900 shadow-[0_8px_24px_rgb(0_0_0/0.45)] motion-safe:transition-[opacity,translate] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.2,0,0,1)] data-[phase=entering]:translate-y-2 data-[phase=entering]:opacity-0 data-[phase=leaving]:pointer-events-none data-[phase=leaving]:absolute data-[phase=leaving]:top-0 data-[phase=leaving]:left-0 data-[phase=leaving]:translate-y-2 data-[phase=leaving]:opacity-0'

/**
 * The box a toast stands in: a live region that is on the page, with no height before any words come. It is the place a
 * toast that is going out lies against, over the toast that comes in its place.
 */
export const UNDO_LIVE_BOX_CLASS = 'relative min-w-0'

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
  'group inline-flex min-h-10 any-pointer-coarse:min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-base font-medium text-blue-800 select-none hover:bg-blue-50 active:bg-blue-100 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The words of a follow-up: they give a little under the press where motion is welcome. */
export const FOLLOW_UP_WORDS_CLASS =
  'motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The dot between the two follow-ups: a drawn point, hidden from assistive technology. */
export const SEPARATOR_CLASS = 'size-1 shrink-0 rounded-full bg-neutral-500'

/** The place of the close control: the card's top-right corner. */
export const CLOSE_CORNER_CLASS = 'absolute end-1 top-1'

/** The list of workspaces. */
export const ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-[10px] border border-white/10 bg-neutral-900 px-4 py-2.5 text-sm text-neutral-100'

/** The words of the trash: a heading with room to land the focus on, whose count keeps one width for every digit. */
export const TRASH_HEADING_CLASS =
  'text-base font-semibold tabular-nums text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/**
 * A list of workspaces (the page's and the trash's): a column of rows 8 px apart.
 */
export const LIST_CLASS = 'flex flex-col gap-2'

/**
 * The place of a workspace that is in the trash: the size of a row, empty and dashed, with an invisible copy of a row's
 * button inside it so that it is as tall as a row at every width and under a finger. It stands where the row stood and
 * holds the row's place until the workspace is put back: no other row slides into it, so that no Move to trash lies under
 * the pointer that pressed the one before it, and the two lists together are as tall at every moment (`DESIGN.md`, "A
 * control that removes something from a flow leaves no destructive control under the pointer after the press").
 */
export const PLACE_CLASS =
  'flex items-center justify-between gap-3 rounded-[10px] border border-dashed border-white/15 px-4 py-2.5 text-sm'

/** The invisible button inside a place: the height of a row's button, so that a place is as tall as a row. */
export const PLACE_SPACER_CLASS =
  'invisible min-h-10 any-pointer-coarse:min-h-11'

/**
 * The trash: a box with a quiet dashed edge that holds the room of the four workspaces whichever of them it has. A grid
 * of one cell holds an invisible copy of four places ({@link TRASH_RESERVE_CLASS}) under the trash's own list, so that the
 * box is as tall as four rows at every width and under a finger, and a workspace that goes to the trash or comes back
 * moves nothing under it.
 */
export const TRASH_CLASS =
  'grid rounded-[19px] border border-dashed border-white/15 p-2'

/** The invisible copy of four places that gives the trash its height, in the one cell the trash's list lies over. */
export const TRASH_RESERVE_CLASS = `invisible col-start-1 row-start-1 ${LIST_CLASS}`

/** The trash's own list: in the one cell of the trash, from its top. */
export const TRASH_LIST_CLASS = `col-start-1 row-start-1 self-start ${LIST_CLASS}`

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
