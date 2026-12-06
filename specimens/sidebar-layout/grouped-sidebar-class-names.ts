/**
 * The Tailwind classes of the grouped sidebar specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import { PRESS_CLASS, RING_DARK_CLASS } from '../shared/screen-class-names.ts'

/** The shape every row of the sidebar shares: 40 px tall with a mouse, 44 px under a finger, an icon, then words. */
const ROW_SHAPE_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm'

/** A row of the sidebar, as the pointer and the keyboard see it: a lighter ground under the pointer, a shade and a give under a press. */
export const GROUP_ROW_CLASS = `${ROW_SHAPE_CLASS} text-neutral-200 hover:bg-white/10 hover:text-white ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** A page row under a group: it stands on the group's guide line, and the current one is lit and carries a bar at its start. */
export const PAGE_ROW_CLASS = `${ROW_SHAPE_CLASS} px-3 text-neutral-300 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:font-medium aria-[current=page]:text-white aria-[current=page]:shadow-[inset_2px_0_0_var(--color-sky-400)] aria-[current=page]:hover:bg-white/20 ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The list of pages that opens under a group's row, on a thin vertical guide line. */
export const PAGE_LIST_CLASS =
  'my-0.5 ml-4 flex flex-col gap-0.5 border-l border-white/15 pl-2'

/** The small label over a section of rows. */
export const SECTION_LABEL_CLASS =
  'px-2 pt-4 pb-1 text-xs font-medium text-neutral-400'

/** The sidebar: a column that scrolls by itself, on the second ground. */
export const SIDEBAR_CLASS =
  'flex-col gap-0.5 overflow-y-auto border-r border-white/10 bg-neutral-900 p-2 text-neutral-100'

/** The workspace switcher's button: the tile, the name over the plan, and the up-and-down chevrons. */
export const SWITCHER_CLASS = `flex min-h-14 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left hover:bg-white/10 data-popup-open:bg-white/10 ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The tile of a workspace: its two letters on a blue ground. */
export const TILE_CLASS =
  'grid size-9 shrink-0 place-items-center rounded-lg bg-sky-700 text-xs font-semibold text-white'

/** The strip across the top of the page: the toggle, a rule and the breadcrumb. */
export const STRIP_CLASS =
  'flex h-12 shrink-0 items-center gap-1 border-b border-white/10 px-2'

/** The toggle that hides and shows the sidebar. */
export const TOGGLE_CLASS = `grid size-10 any-pointer-coarse:size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-neutral-300 hover:bg-white/10 hover:text-white ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** A level of the breadcrumb that is a button: it brings the sidebar back to that level. */
export const CRUMB_BUTTON_CLASS = `min-h-10 any-pointer-coarse:min-h-11 max-w-40 cursor-pointer truncate rounded-lg px-2 text-sm text-neutral-300 hover:bg-white/10 hover:text-white ${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The current level of the breadcrumb: plain white words, not a control. */
export const CRUMB_CURRENT_CLASS =
  'truncate px-2 text-sm font-medium text-white'

/** A drawn placeholder block of the page, which stands where content would. */
export const PLACEHOLDER_CLASS = 'rounded-2xl bg-white/[0.06]'
