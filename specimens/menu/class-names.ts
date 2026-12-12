/**
 * The Tailwind classes of the Menu specimen that the shared menu classes (`../shared/popup-class-names.ts`) do not hold.
 * Only that specimen loads this file, so a build that shows none of it holds no rule of these classes
 * (`../shared/class-names.ts` says why).
 */

import {
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'

/**
 * The popup of a menu that may be taller than the room it has: it scrolls instead of running off the window. Its corner
 * is 13px, the item's 8px corner plus the 5px (padding and border) between them, so that the item's corner is concentric.
 * Where it scrolls, a fade sticks to its foot and says that more lies below: in the stage's 342px window it ended
 * through the words of its last row, "Text size", with nothing to say so (`DESIGN.md`, "A scroll area shows that more
 * lies beyond its edge", #845). The fade is a box of 1.5rem after the last row, which stands under that row once the
 * menu is scrolled to its end.
 */
export const EDIT_MENU_POPUP_CLASS = `${MENU_POPUP_CLASS} max-h-(--available-height) overflow-y-auto rounded-[13px]! after:pointer-events-none after:sticky after:bottom-0 after:block after:h-6 after:bg-linear-to-b after:from-transparent after:to-neutral-900 after:content-['']`

/** The item that opens a submenu: an item, which stays lit while its submenu is open. */
export const SUBMENU_TRIGGER_CLASS = `${MENU_ITEM_CLASS} data-popup-open:bg-white/10`

/** The note the menu works on: a bordered panel under the title bar. */
export const NOTE_PANEL_CLASS =
  'overflow-hidden rounded-lg border border-white/15 bg-neutral-950'

/** The title bar of the note's window: the name of the note, and the Edit button at its end. */
export const NOTE_BAR_CLASS =
  'flex items-center justify-between gap-3 border-b border-white/10 bg-neutral-900 px-3 py-2'

/** The lines of the note: one under another with room between. */
export const NOTE_LINES_CLASS = 'flex flex-col gap-2 p-4 text-neutral-100'

/** A line of the note with Word wrap on: it breaks at the edge. */
export const WRAPPED_LINE_CLASS = 'break-words'

/** A line of the note with Word wrap off: it stays on one row and ends in an ellipsis where the panel ends. */
export const UNWRAPPED_LINE_CLASS = 'truncate'

/** The size of the note's text for each radio item of Text size: whole class names, one for each size. */
export const TEXT_SIZE_CLASS = {
  small: 'text-sm',
  medium: 'text-base',
  large: 'text-lg',
} as const

/** What the note says when no line is left: quiet text in the place the lines were. */
export const EMPTY_NOTE_CLASS = 'p-4 text-sm text-neutral-400'

/** The sample popup of the state key: a menu's surface without a position, as wide as its sample's column. Its corner is the real popup's 13px. */
export const SAMPLE_POPUP_CLASS =
  'w-full rounded-[13px] border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/** The shape every row of a sample shares: the real item's, without the pointer's looks. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-9 select-none items-center gap-2 rounded-lg px-3 py-1.5'

/** The pinned looks of a sample row, each the whole look so that no two classes of one property meet. */
export const SAMPLE_ROW_LOOK_CLASS = {
  plain: 'text-neutral-100',
  highlighted:
    'bg-white/10 text-white outline-2 -outline-offset-2 outline-white/70',
  off: 'text-neutral-500',
  danger: 'text-rose-300',
} as const
