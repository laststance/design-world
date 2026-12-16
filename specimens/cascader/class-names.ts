/**
 * The Tailwind classes of the cascader specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on a real option, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 */

/** The field that shows the chosen path and opens the panel: 44 px tall, so that a finger has a target. */
export const FIELD_CLASS =
  'flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-white/20 bg-neutral-900 px-3 py-2 text-left text-[15px] text-neutral-50 hover:border-white/40 hover:bg-neutral-800 active:bg-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-popup-open:border-white/60 motion-safe:transition-colors motion-safe:duration-150'

/** The words of a field with nothing chosen. */
export const PLACEHOLDER_CLASS = 'text-neutral-400'

/** The panel that holds the columns: it never grows past the window and scrolls sideways when the columns do not fit. */
export const PANEL_CLASS =
  'max-w-[calc(100vw-1rem)] overflow-x-auto rounded-lg border border-white/15 bg-neutral-900 text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.6)] outline-none'

/** The panel of the phone layout: one list at a time, as wide as the window leaves room for. */
export const DRILL_PANEL_CLASS =
  'w-[min(24rem,calc(100vw-1rem))] overflow-hidden rounded-lg border border-white/15 bg-neutral-900 text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.6)] outline-none'

/** The row of columns. */
export const COLUMNS_ROW_CLASS = 'flex w-max'

/** One column: a list of options that scrolls when it is long. */
export const COLUMN_CLASS =
  'max-h-64 w-44 shrink-0 overflow-y-auto border-r border-white/10 p-1 last:border-r-0 any-pointer-coarse:w-52'

/** The one list of the phone layout. */
export const DRILL_LIST_CLASS = 'max-h-72 overflow-y-auto p-1'

/**
 * An option: 40 px tall with a mouse, 44 on a device with a touch screen. The next level it opens (`data-expanded`), a place on the
 * chosen path (`aria-selected`) and a disabled option (`aria-disabled`) each look different from rest.
 */
export const OPTION_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left text-sm text-neutral-100 select-none hover:bg-white/10 active:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white data-expanded:bg-white/15 aria-selected:font-semibold aria-selected:text-white aria-disabled:cursor-not-allowed aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent motion-safe:transition-colors motion-safe:duration-150'

/** The pinned look of an option in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_OPTION_CLASS = {
  rest: '',
  hover: 'bg-white/10',
  focus: 'outline-2 -outline-offset-2 outline-white',
  press: 'bg-white/5',
} as const

/** The little arrow at the end of an option that opens a next level. */
export const NEXT_ARROW_CLASS = 'shrink-0 text-neutral-300'

/** The word that stands at the end of a disabled option: a word, never a colour alone. */
export const UNAVAILABLE_WORD_CLASS = 'shrink-0 text-xs text-neutral-300'

/** What a column says in place of its options: that it loads, or that it is empty. */
export const COLUMN_NOTE_CLASS = 'px-3 py-2 text-sm text-neutral-300'

/** The sentence under the field that says what the last move did. */
export const MESSAGE_CLASS = 'min-h-5 text-sm text-neutral-300'

/** The button that goes back one level in the phone layout: 44 px tall. */
export const BACK_BUTTON_CLASS =
  'flex min-h-11 w-full items-center gap-2 rounded-t-lg border-b border-white/10 px-3 text-left text-sm font-medium text-neutral-100 hover:bg-white/10 active:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The title of the level in the phone layout. */
export const LEVEL_TITLE_CLASS =
  'px-4 pt-3 pb-1 text-xs font-semibold tracking-wide text-neutral-300 uppercase'

/** A sample panel pinned open for the state key. */
export const SAMPLE_PANEL_CLASS =
  'flex w-max max-w-full overflow-hidden rounded-lg border border-white/15 bg-neutral-900'

/**
 * The one-list panel pinned on a level for the state key: the live panel's ground and edge, as wide as the key's column
 * (the live panel is as wide as the window leaves room for, up to 24rem), its parts one under another.
 */
export const SAMPLE_DRILL_PANEL_CLASS =
  'w-full overflow-hidden rounded-lg border border-white/15 bg-neutral-900 text-neutral-100'

/**
 * A sample field pinned for the state key: the look of the field without its button. The key's cell gives it 9.5rem
 * (152 px), and "Choose a place" (about 100 px) with the chevron (14 px) must stand on one line there, as it does in the
 * live field: a gap of 8 px and a padding of 10 px leave 8 px to spare, where 12 and 12 left 4.
 */
export const SAMPLE_FIELD_CLASS =
  'flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-2 text-left text-[15px] text-neutral-50'

/** The face of an option in the state key: the same size, type and padding as a real one, with no look of its own. */
export const SAMPLE_OPTION_CLASS =
  'flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left text-sm text-neutral-100'

/** The pinned look of an option that is open, one that is on the chosen path and one that is disabled. */
export const PINNED_OPTION_STATE_CLASS = {
  expanded: 'bg-white/15',
  chosen: 'font-semibold text-white',
  disabled: 'text-neutral-400',
} as const
