/**
 * The Tailwind classes of the drill-down menu specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on a real row, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 */

/**
 * The frame of the menu: it clips the levels that wait beside the one that shows. It clips with `overflow: clip` and not
 * `hidden`, because a box that is hidden can still be scrolled by the focus, which would carry the new level out of
 * the frame.
 */
export const FRAME_CLASS =
  'relative w-full max-w-sm overflow-clip rounded-xl border border-white/15 bg-neutral-900'

/** One level: a panel as wide as the frame, which slides where motion is welcome and sits at once where it is not. */
export const LEVEL_CLASS =
  'absolute inset-0 flex flex-col bg-neutral-900 motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out'

/** The title of a level: a row of the same height as an item, which nothing presses. */
export const TITLE_ROW_CLASS =
  'flex h-11 shrink-0 items-center px-4 text-xs font-semibold tracking-wide text-neutral-300 uppercase'

/** The button that goes back one level: a row of the same height as an item. */
export const BACK_BUTTON_CLASS =
  'flex h-11 w-full shrink-0 items-center gap-2 border-b border-white/10 px-4 text-left text-sm font-medium text-neutral-100 hover:bg-white/10 active:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The group of items under the title. */
export const ITEMS_CLASS = 'flex flex-col'

/**
 * An item: a row 44 px tall. A disabled one (`aria-disabled`) stays pressable for the keyboard to land on, and says so
 * in a word; the leaf chosen last (`data-chosen`) is bold with a lighter row.
 */
export const ITEM_CLASS =
  'flex h-11 w-full items-center justify-between gap-2 px-4 text-left text-sm text-neutral-100 last:rounded-b-xl hover:bg-white/10 active:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white data-chosen:bg-white/10 data-chosen:font-semibold aria-disabled:cursor-not-allowed aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent motion-safe:transition-colors motion-safe:duration-150'

/** The pinned look of an item in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_ITEM_CLASS = {
  rest: '',
  hover: 'bg-white/10',
  focus: 'outline-2 -outline-offset-2 outline-white',
  press: 'bg-white/5',
} as const

/** The arrow at the end of an item that opens a next level, and the arrow of the Back button. */
export const ARROW_CLASS = 'shrink-0 text-neutral-300'

/** The word at the end of a disabled item, and of the item chosen last: a word, never a colour alone. */
export const WORD_CLASS = 'shrink-0 text-xs text-neutral-300'

/** The sentence under the menu that says what the last move did. */
export const MESSAGE_CLASS = 'min-h-5 text-sm text-neutral-300'

/** The face of a row in the state key: the same size, type and padding as a real one, with no look of its own. */
export const SAMPLE_ROW_CLASS =
  'flex h-11 w-full items-center justify-between gap-2 rounded-md px-4 text-left text-sm text-neutral-100'

/** The pinned look of a disabled item and of the leaf chosen last. */
export const PINNED_ITEM_STATE_CLASS = {
  disabled: 'text-neutral-400',
  chosen: 'bg-white/10 font-semibold',
} as const
