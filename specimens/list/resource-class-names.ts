/**
 * The Tailwind classes of the resource list specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import { PRESS_CLASS, RING_DARK_CLASS } from '../shared/screen-class-names.ts'

/** The shade and the ring every control of the screen answers with. */
const ANSWER_CLASS = `${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The rail of boards: a column from 768 px, a row that scrolls by itself on a phone. */
export const BOARD_RAIL_CLASS =
  'shrink-0 border-b border-white/10 bg-stone-900 p-2 text-stone-100 md:w-48 md:border-r md:border-b-0 md:p-3'

/** A board button in the rail; the current board is lit and heavier. */
export const BOARD_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center rounded-lg px-3 text-sm whitespace-nowrap text-stone-300 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:font-medium aria-[current=page]:text-white aria-[current=page]:hover:bg-white/20 ${ANSWER_CLASS}`

/** What every quiet button of the screen shares, but its side padding. */
const QUIET_BUTTON_BASE_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/20 bg-stone-900 text-sm font-medium text-stone-100 hover:bg-stone-800 data-popup-open:bg-stone-800 ${ANSWER_CLASS}`

/** A quiet button of the screen: an outlined one. */
export const QUIET_BUTTON_CLASS = `${QUIET_BUTTON_BASE_CLASS} px-3`

/** A quiet button with an icon at its start: the icon's side takes 2px less room than the words' side. */
export const ICON_QUIET_BUTTON_CLASS = `${QUIET_BUTTON_BASE_CLASS} pr-3 pl-2.5`

/** A borderless icon-only dismiss button on a status bar, without the quiet button's resting border or fill. */
export const DISMISS_BUTTON_CLASS = `flex size-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-transparent p-0 text-sm font-medium text-stone-100 hover:bg-stone-800 data-popup-open:bg-stone-800 ${ANSWER_CLASS}`

/** The one filled button of a dialog. */
export const FILLED_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 min-w-24 cursor-pointer items-center justify-center rounded-lg bg-amber-300 px-4 text-sm font-semibold text-stone-950 hover:bg-amber-200 ${ANSWER_CLASS}`

/** The scroller that holds the sections: it is the one box of the screen that scrolls, and it is a stop of its own. */
export const LIST_SCROLLER_CLASS = `min-h-0 flex-1 overflow-y-auto px-3 pb-6 md:px-6 ${RING_DARK_CLASS}`

/** A row of a section: a ground under the pointer and while a control inside it has the keyboard. */
export const ROW_CLASS =
  'group/row relative flex min-h-14 items-center gap-3 rounded-xl px-2 hover:bg-white/5 has-focus-visible:bg-white/5 motion-safe:transition-colors motion-safe:duration-150'

/**
 * The room of a row that a press has just removed: as tall as the row was (a style), empty and dashed, with the row's
 * shape. It is no control, so the point that pressed the row's Remove button holds nothing to press until the pointer has
 * left the list.
 */
export const ROOM_CLASS = 'rounded-xl border border-dashed border-white/15'

/** The title of a row, a fake link: a shade lighter under the pointer and a darker one while pressed. */
export const ROW_LINK_CLASS = `flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg hover:bg-white/10 ${ANSWER_CLASS}`

/** The three-dot button of a section's title: it lights while its menu is open. */
export const SECTION_MENU_BUTTON_CLASS = `grid size-11 cursor-pointer place-items-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white data-popup-open:bg-white/10 ${ANSWER_CLASS}`

/** The cluster of three icon buttons at the end of a row: hidden until the row is hovered or has the focus, always on a touch screen and a phone. */
export const ROW_ACTIONS_CLASS =
  'flex shrink-0 items-center opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 max-sm:opacity-100 any-pointer-coarse:opacity-100 motion-safe:transition-opacity motion-safe:duration-150'

/** One icon button of the cluster, which carries its own tooltip. */
export const ICON_BUTTON_CLASS = `group/button relative grid size-11 cursor-pointer place-items-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white ${ANSWER_CLASS}`

/** The tooltip of an icon button: words that name the list the button acts on, drawn over the row and taking no press. */
export const TOOLTIP_CLASS =
  'pointer-events-none absolute -top-8 right-0 z-10 rounded-md bg-stone-100 px-2 py-1 text-xs font-medium whitespace-nowrap text-stone-950 opacity-0 group-focus-visible/button:opacity-100 group-hover/button:opacity-100 max-sm:hidden motion-safe:transition-opacity motion-safe:duration-150'

/** The dashed zone of an empty section. */
export const EMPTY_SECTION_CLASS =
  'rounded-xl border border-dashed border-white/25 px-4 py-5 text-center text-sm text-stone-300'

/**
 * The slot under the list where the toast stands: it keeps its height whether a toast is in it or not. Its height is
 * the toast's: the 44px Dismiss, the toast's 4px above and below and its border, the slot's 8px above and below and its
 * top rule; a slot of 64px shrank 7px when Undo took the toast away (#657).
 */
export const TOAST_SLOT_CLASS =
  'flex min-h-[calc(2.75rem+0.5rem+2px+1rem+1px)] shrink-0 items-center border-t border-white/10 bg-stone-950 px-3 py-2 md:px-6'

/** The toast: a raised card with its words and its Undo button. */
export const TOAST_CLASS =
  'flex w-full max-w-lg items-center gap-2 rounded-[13px] border border-white/15 bg-stone-800 py-1 pr-1 pl-4 text-sm text-stone-100 shadow-[0_8px_24px_rgb(0_0_0/0.5)]'

/** The Undo button inside the toast. */
export const UNDO_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-amber-300 px-3 text-sm font-semibold text-stone-950 hover:bg-amber-200 ${ANSWER_CLASS}`

/** A field of the edit dialog. */
export const FIELD_CLASS =
  'w-full rounded-lg border border-white/20 bg-stone-950 px-3 py-2 text-sm text-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The card of the edit dialog: it stands in the middle of the window, as wide as 26 rem or the window allows. */
export const EDIT_CARD_CLASS =
  'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-2xl border border-white/15 bg-stone-900 p-5 text-stone-100 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none'

/** The scrim behind the edit dialog. */
export const SCRIM_CLASS = 'fixed inset-0 z-40 bg-black/60'

/** The popover that adds a resource: a source list at its start and the results at its end, one above the other on a phone. */
export const ADD_POPOVER_CLASS =
  'flex w-[min(34rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/15 bg-stone-900 text-stone-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)] sm:flex-row'

/** A source of the add popover; the chosen one is lit and heavier. */
export const SOURCE_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-left text-sm whitespace-nowrap text-stone-300 hover:bg-white/10 hover:text-white aria-pressed:bg-white/10 aria-pressed:font-medium aria-pressed:text-white ${ANSWER_CLASS}`

/** The small Add button beside a result. */
export const RESULT_ADD_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 min-w-16 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/20 px-3 text-sm font-medium text-stone-100 hover:bg-white/10 aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-stone-400 aria-disabled:hover:bg-transparent aria-disabled:active:brightness-100 ${ANSWER_CLASS}`
