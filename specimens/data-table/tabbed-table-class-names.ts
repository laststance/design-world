/**
 * The Tailwind classes of the tabbed table specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`class-names.ts` says why).
 */
import { PRESS_CLASS, RING_DARK_CLASS } from '../shared/screen-class-names.ts'

/** The shade and the ring every control of the table answers with. */
const ANSWER_CLASS = `${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The sidebar: a dark column from 768 px; a phone has a strip in its place. */
export const TABLE_SIDEBAR_CLASS =
  'hidden w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r border-white/10 bg-neutral-900 p-3 text-sm text-neutral-100 md:flex'

/** A row of the sidebar. */
export const TABLE_NAV_ROW_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-neutral-300 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:font-medium aria-[current=page]:text-white aria-[current=page]:hover:bg-white/20 ${ANSWER_CLASS}`

/** The primary action of the sidebar: a light filled button that fills the row. */
export const QUICK_ADD_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-lg bg-neutral-200 px-3 text-sm font-semibold text-neutral-950 hover:bg-white ${ANSWER_CLASS}`

/** The strip a phone gets in place of the sidebar. */
export const PHONE_STRIP_CLASS =
  'flex shrink-0 items-center gap-2 border-b border-white/10 bg-neutral-900 p-2 md:hidden'

/**
 * The track of the tabs: a rounded dark bar that scrolls sideways when the tabs do not fit, and fades its last 2.5rem
 * so that a tab cut at the edge reads as one of more (`DESIGN.md`, "A scroll area shows that more lies beyond its edge":
 * in the stage's 342px window the bar ended on the Blocked tab with nothing to say the tabs went on). Its end room is as
 * wide as the fade, so the last tab stands clear of it once the bar is scrolled to its end. Firefox makes the bar a Tab
 * stop of its own, and a mask cuts the ring drawn round it, so the bar drops the fade while it has the focus.
 */
export const TAB_TRACK_CLASS =
  'flex gap-1 overflow-x-auto rounded-xl bg-neutral-900 p-1 pe-10 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] focus-visible:[mask-image:none]'

/** A tab: the chosen one is a raised lighter segment; the badge holds the count. */
export const TAB_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-neutral-300 hover:bg-white/10 hover:text-white aria-selected:bg-neutral-700 aria-selected:text-white aria-selected:hover:bg-neutral-600 ${ANSWER_CLASS}`

/** The count on a tab. */
export const TAB_BADGE_CLASS =
  'rounded-full bg-white/15 px-2 text-xs font-medium text-neutral-100 tabular-nums'

/** A button of the toolbar: an outlined dark one, whose first icon takes 2px less room on its side than its words do. */
export const TOOLBAR_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-neutral-900 pr-3 pl-2.5 text-sm font-medium text-neutral-100 hover:bg-neutral-800 data-popup-open:bg-neutral-800 ${ANSWER_CLASS}`

/**
 * The region that holds the table: it scrolls sideways by itself, holds the table's screen-reader words (which stand at
 * their place in the table, not at the page's edge) and is a stop of its own. It fades its last 2.5rem so that a column
 * cut at the edge reads as one of more, and drops the fade while it has the focus, so that its ring stands whole (the
 * keys then scroll it); its end room is as wide as the fade.
 */
export const TABLE_REGION_CLASS = `relative overflow-x-auto rounded-xl border border-white/10 bg-neutral-900/60 pe-10 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] focus-visible:[mask-image:none] ${RING_DARK_CLASS}`

/** The table: as wide as its columns need, and no narrower than the region. */
export const TABLE_CLASS =
  'w-full min-w-[42rem] border-collapse text-left text-sm'

/** The words of a header cell (TASK, KIND): the live header and the key's picture of it set them alike. */
export const HEAD_WORDS_CLASS =
  'text-xs font-semibold tracking-wide text-neutral-300 uppercase'

/** A header cell. */
export const HEAD_CELL_CLASS = `border-b border-white/10 px-3 py-3 ${HEAD_WORDS_CLASS}`

/** A body row: a lighter band under the pointer and a stronger one while it is ticked; the dragged row is lifted. */
export const ROW_CLASS =
  'border-b border-white/10 last:border-b-0 hover:bg-white/[0.04] data-[selected]:bg-white/[0.08] data-[dragging]:bg-neutral-700 data-[dragging]:shadow-[0_8px_24px_rgb(0_0_0/0.5)]'

/** A body cell. */
export const CELL_CLASS = 'px-3 py-1 align-middle text-neutral-100'

/** The drag handle: a grip drawn in dots on a 44 px button, which a finger can drag with no scroll taking over. */
export const HANDLE_CLASS = `grid size-11 touch-none cursor-grab place-items-center rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white active:cursor-grabbing active:bg-neutral-950 active:brightness-[0.65] ${ANSWER_CLASS}`

/** The kind tag: a small outlined chip. */
export const KIND_TAG_CLASS =
  'inline-block rounded-md border border-white/20 px-2 py-0.5 text-xs text-neutral-200'

/** The look of each status pill: a ground and ink for each, with the icon and the words beside them. */
export const STATUS_PILL_CLASS = {
  'in-progress': 'bg-sky-950 text-sky-200 ring-sky-400/40',
  blocked: 'bg-rose-950 text-rose-200 ring-rose-400/40',
  done: 'bg-emerald-950 text-emerald-200 ring-emerald-400/40',
} as const

/** The shape every status pill shares. */
export const STATUS_PILL_SHAPE_CLASS =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset'

/**
 * The check box's drawn box: 20 px, with the tick or the dash that the native box's state shows. The native box covers
 * its label and is invisible, so the pointer is over the input and the box answers it through `peer-`: a lighter edge
 * and ground under the pointer (a step darker on a ticked box, which is white), a shade while pressed, and an ease
 * for a reader who welcomes motion.
 */
export const BOX_CLASS =
  'grid size-5 place-items-center rounded-md border border-neutral-400 bg-neutral-950 text-neutral-950 peer-hover:border-white peer-hover:bg-neutral-800 peer-checked:border-white peer-checked:bg-white peer-checked:peer-hover:bg-neutral-200 peer-indeterminate:border-white peer-indeterminate:bg-white peer-indeterminate:peer-hover:bg-neutral-200 peer-active:brightness-[0.82] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white motion-safe:transition-[background-color,border-color,filter] motion-safe:duration-150'

/**
 * The drawn box filled white, as the native box draws it once it is ticked or shows the dash: the key's pictures of a
 * ticked row and of the header box hold it on with no input beside them, and one string keeps the base colours of
 * {@link BOX_CLASS} out, so that no order of the rules hides the white.
 */
export const FILLED_BOX_CLASS =
  'grid size-5 place-items-center rounded-md border border-white bg-white text-neutral-950'
