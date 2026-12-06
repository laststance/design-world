/**
 * The Tailwind classes of the sort menu specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why). The menu's panel, its separator and its check's
 * place come from `../shared/popup-class-names.ts`, and the button's shape from `../shared/sized-button-class-names.ts`.
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written twice on purpose: once behind its own
 * selector on the real control, and once pinned as plain classes on the sample of the state key. A look that a Base UI
 * part marks with a `data-` attribute (`data-highlighted`) is written once: the pinned sample carries the same attribute.
 */

/** The value in the button's label: the live value, in the accent colour, so that the current sort reads without opening the menu. */
export const VALUE_CLASS = 'text-sky-300'

/** The toolbar over the list: the button at its right edge. */
export const TOOLBAR_CLASS = 'flex items-center justify-end gap-3'

/**
 * One item of the menu: 40 px tall with a mouse and 44 px where a finger is, a place for the check, and the light of the
 * item the pointer or the keyboard is on, with an inset ring so that it is never colour alone.
 */
export const SORT_ITEM_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 cursor-default select-none items-center gap-2 rounded-lg px-3 py-1.5 text-neutral-100 outline-0 data-highlighted:bg-white/10 data-highlighted:text-white data-highlighted:outline-2 data-highlighted:-outline-offset-2 data-highlighted:outline-white/70'

/** The list of files: rules between rows, in a box with rounded corners. */
export const FILE_LIST_CLASS =
  'divide-y divide-white/10 overflow-hidden rounded-lg border border-white/10 bg-neutral-950'

/** One row of the list: the name at the left, the size and the age at the right. */
export const FILE_ROW_CLASS =
  'flex items-center justify-between gap-3 px-3 py-2.5 text-sm'

/** The words of a row that the list is sorted by: brighter than the others, so that the key is easy to follow. */
export const FILE_KEY_CLASS = 'text-neutral-50'

/** The words of a row that the list is not sorted by. */
export const FILE_OTHER_CLASS = 'text-neutral-400'

/** The group of a row's two facts, which stays on one line while the name wraps. */
export const FILE_FACTS_CLASS = 'flex shrink-0 items-center gap-4 text-right'

/** The pinned look of an item of a sample menu in the state key. */
export const SAMPLE_ITEM_CLASS =
  'flex min-h-6 items-center gap-1.5 rounded-md px-1.5 text-xs text-neutral-100'

/** The pinned look of an item with the pointer on it. */
export const SAMPLE_ITEM_HIGHLIGHTED_CLASS =
  'flex min-h-6 items-center gap-1.5 rounded-md bg-white/10 px-1.5 text-xs text-white outline-2 -outline-offset-2 outline-white/70'

/** The row of a sample list in the state key. */
export const SAMPLE_ROW_CLASS =
  'flex items-center justify-between gap-2 text-xs text-neutral-200'

/** The shape of the sort button in the state key: smaller, on one line, so that it fits the key's narrow column. */
export const SAMPLE_BUTTON_CLASS =
  'inline-flex min-h-8 w-fit items-center gap-1 rounded-lg border px-2 text-xs font-medium whitespace-nowrap'
