/**
 * The Tailwind classes of The Three Dots specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * Each look of the dots button and of a menu item is written twice on purpose: once behind its own selector (`hover:`,
 * `active:`, `data-popup-open:`, `data-highlighted:`) on the real control, and once pinned as plain classes on the
 * sample of the state key. A Tailwind class has to appear whole in a source file, so the two cannot be built from one
 * string.
 */

/** A row of the list: a document with its name, its facts and its three dots. */
export const ROW_CLASS =
  'relative flex min-h-16 items-center gap-3 px-2 py-2 data-chosen:bg-emerald-950/40 data-chosen:shadow-[inset_3px_0_0_#34d399]'

/** The list of rows: ruled above, between and below. */
export const ROW_LIST_CLASS =
  'divide-y divide-white/10 border-y border-white/10'

/** The small square that stands for a document's kind at the start of its row. */
export const DOCUMENT_MARK_CLASS = 'size-9 shrink-0 rounded-md bg-white/10'

/** The words of a row: its name and, under it, its facts or the action just chosen. */
export const ROW_TEXT_CLASS = 'flex min-w-0 flex-1 flex-col'

/** A document's name. */
export const ROW_NAME_CLASS = 'truncate text-[15px] font-medium text-neutral-50'

/** The line under a name: what kind of document it is, and when it was edited. */
export const ROW_FACTS_CLASS = 'truncate text-sm text-neutral-400'

/** The line under the name of the row whose action was just chosen: a word, never a colour alone. */
export const ROW_CHOSEN_CLASS = 'truncate text-sm font-medium text-emerald-300'

/** A document's status, drawn as a pill from 640 px up. */
export const ROW_STATUS_CLASS =
  'hidden shrink-0 rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-neutral-300 sm:inline'

/**
 * The three dots button: a round 44 px target with the dots inside. Hover, press and the open menu each paint the
 * circle a little paler; focus draws a white ring off its edge.
 */
export const DOTS_BUTTON_CLASS =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-neutral-300 hover:bg-white/10 hover:text-neutral-50 active:brightness-[0.82] data-popup-open:bg-white/20 data-popup-open:text-white data-popup-open:hover:bg-white/30 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/** The pinned look of each state of the dots button, on the samples of the state key. */
export const PINNED_DOTS_CLASS = {
  rest: 'text-neutral-300',
  hover: 'bg-white/10 text-neutral-50',
  focus: 'text-neutral-300 outline-2 outline-offset-2 outline-white',
  press:
    'text-neutral-300 [@media(hover:hover)]:bg-white/10 [@media(hover:hover)]:text-neutral-50 brightness-[0.82]',
  open: 'bg-white/20 text-white',
} as const

/** The base of a sample of the dots button: its size and shape, with no paint. */
export const SAMPLE_DOTS_CLASS =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full'

/** One dot of the three. */
export const DOT_CLASS = 'size-1.5 rounded-full bg-current'

/** How the three dots stand: side by side, or one above the other. */
export const DOTS_LAYOUT_CLASS = {
  horizontal: 'flex items-center gap-1',
  vertical: 'flex flex-col items-center gap-1',
} as const

/** The menu's positioner: above the rows. */
export const POSITIONER_CLASS = 'z-50 outline-none'

/**
 * The menu's popup: a dark panel with a hairline border and a deep shadow, 14 rem wide and never wider than the screen.
 * It scales in from its anchor, and only where motion is welcome.
 */
export const MENU_POPUP_CLASS =
  'w-56 max-w-[calc(100vw-1rem)] origin-(--transform-origin) rounded-[14px] border border-white/10 bg-neutral-900 p-1 text-neutral-100 shadow-2xl shadow-black/60 outline-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-safe:transition-[opacity,scale] motion-safe:duration-150'

/** The shape of every menu item: 44 px tall so that a finger has a target, with its words and its reason at the two ends. */
export const MENU_ITEM_CLASS =
  'flex min-h-11 w-full cursor-default items-center justify-between gap-3 rounded-lg px-3 text-sm outline-none select-none motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/**
 * The colours of an ordinary item. The keyboard and the pointer highlight it (`data-highlighted`); a disabled item is
 * dimmer, keeps no highlight wash and says why in words.
 */
export const NEUTRAL_ITEM_CLASS =
  'text-neutral-100 data-highlighted:bg-white/10 data-highlighted:text-white data-highlighted:active:brightness-[0.82] data-disabled:text-neutral-400 data-disabled:data-highlighted:bg-transparent data-disabled:data-highlighted:active:bg-transparent'

/**
 * The colours of the danger item: red, and a red wash when highlighted. It does not carry the ordinary colours, whose
 * highlighted text would fight its own.
 */
export const DANGER_ITEM_CLASS =
  'text-red-300 data-highlighted:bg-red-500/20 data-highlighted:text-red-200 data-highlighted:active:brightness-[0.82]'

/** The word beside a disabled item that says why it cannot be chosen. */
export const REASON_CLASS = 'text-xs text-neutral-400'

/** The line between the items and the danger item. */
export const SEPARATOR_CLASS = 'mx-2 my-1 h-px bg-white/10'

/** The pinned look of an item, for the samples of the state key. */
export const PINNED_ITEM_CLASS = {
  rest: 'text-neutral-100',
  highlighted: 'bg-white/10 text-white',
  disabled: 'text-neutral-400',
  dangerHighlighted: 'bg-red-500/20 text-red-200',
} as const

/** The base of a sample of a menu item. */
export const SAMPLE_ITEM_CLASS =
  'flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-sm'

/** The row shown when no documents are left: a dashed box that says so and holds the way back. */
export const EMPTY_LIST_CLASS =
  'grid min-h-40 place-items-center gap-3 rounded-xl border border-dashed border-white/25 px-4 py-8 text-center'

/** The sentence of the empty list. */
export const EMPTY_TITLE_CLASS = 'text-base font-medium text-neutral-100'

/** The control that restores the sample documents. */
export const RESTORE_BUTTON_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/** The pinned row of the chosen state on the key: the same look as a real row that was just chosen. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-16 w-full items-center gap-3 rounded-lg px-2 py-2'

/** The pinned chosen look of a row. */
export const PINNED_CHOSEN_ROW_CLASS =
  'bg-emerald-950/40 shadow-[inset_3px_0_0_#34d399]'

/** The sample of the empty list, smaller than the real one. */
export const SAMPLE_EMPTY_CLASS =
  'grid min-h-24 w-full place-items-center rounded-xl border border-dashed border-white/25 px-3 text-center text-sm text-neutral-100'

/** A menu drawn small on the key, as a card with the items inside it. */
export const SAMPLE_MENU_CLASS =
  'w-full rounded-[14px] border border-white/10 bg-neutral-900 p-1 text-neutral-100'
