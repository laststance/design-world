/**
 * The Tailwind classes of the context menu specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that the menu marks with an attribute (`data-highlighted`, `data-disabled`, `data-popup-open`) is written once:
 * the pinned sample of the state key carries the same attribute. A look that only the pointer or the keyboard makes
 * (`hover:`, `active:`, `focus-visible:`) is written twice, once behind its own selector on the real row and once pinned
 * as plain classes on the sample.
 */

import {
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'

/** The shape every row that opens a menu shares: 48px tall, which a finger and a mouse both reach. */
const ROW_SHAPE_CLASS =
  'flex min-h-12 w-full items-center gap-3 rounded-lg border px-3 text-left text-sm'

/**
 * A file's row: the button that opens the menu of that file. A shade lighter under the pointer, a shade darker while
 * pressed, a white outline for the keyboard, and the lit look while its menu is open (`aria-expanded`).
 */
export const FILE_ROW_CLASS = `${ROW_SHAPE_CLASS} cursor-context-menu border-white/10 bg-neutral-900 text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-expanded:border-blue-300/60 aria-expanded:bg-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150`

/** The empty part of the folder: a dashed box that opens the other menu, with the row's shade and ring. */
export const SPACE_ROW_CLASS = `${ROW_SHAPE_CLASS} cursor-context-menu justify-center border-dashed border-white/25 bg-transparent text-neutral-300 hover:bg-white/10 active:brightness-[0.82] aria-expanded:border-blue-300/60 aria-expanded:bg-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150`

/** The end of a file's row: the word Pinned, when the file is pinned, and its size. */
export const ROW_FACTS_CLASS = 'ms-auto flex items-center gap-2'

/** A file's size, quiet. */
export const ROW_FACT_CLASS = 'text-xs text-neutral-300'

/** The word Pinned on a pinned file: a word with a border, so that the state never rests on a colour alone. */
export const PINNED_WORD_CLASS =
  'rounded-sm border border-white/30 px-1.5 text-xs font-medium text-neutral-100'

/** The element that wraps a row for the context menu. */
export const AREA_CLASS = 'block'

/** The list of the file rows. */
export const FILE_LIST_CLASS = 'flex flex-col gap-2'

/** The popup of a context menu: the menus' shared surface. */
export const CONTEXT_POPUP_CLASS = MENU_POPUP_CLASS

/** An entry of the menu. */
export const CONTEXT_ITEM_CLASS = MENU_ITEM_CLASS

/** The reason an unavailable entry gives, on a line under its name. */
export const REASON_CLASS = 'block w-full text-xs text-neutral-400'

/** The entry that opens the submenu: an item with its arrow at the end, lit while its submenu is open. */
export const SUBMENU_TRIGGER_CLASS = `${MENU_ITEM_CLASS} data-popup-open:bg-white/10`

/** The picture of a file in a sample of the key: the row without a button. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-12 w-full items-center gap-3 rounded-lg border border-white/10 bg-neutral-900 px-3 text-sm text-neutral-100'

/** The row of a sample whose menu is open: the lit look the real row takes while its menu is open. */
export const SAMPLE_ROW_OPEN_CLASS =
  'flex min-h-12 w-full items-center gap-3 rounded-lg border border-blue-300/60 bg-blue-950 px-3 text-sm text-neutral-100'

/** The empty space as a sample of the key. */
export const SAMPLE_SPACE_CLASS =
  'flex min-h-12 w-full items-center justify-center rounded-lg border border-dashed border-blue-300/60 bg-blue-950 px-3 text-sm text-neutral-100'

/** The menu of a sample: the popup's surface in the width of its column, a little in from the row's left edge. */
export const SAMPLE_MENU_CLASS = 'mt-2 ms-6 max-w-56'

/** A sample of the key that holds the shut state: the file's row and the dashed hint that the menu opens there. */
export const SAMPLE_HINT_CLASS =
  'mt-2 ms-6 max-w-56 rounded-lg border border-dashed border-white/25 p-3 text-center text-xs text-neutral-300'
