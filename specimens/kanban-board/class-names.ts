/**
 * The Tailwind classes of the Kanban board specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * Each state of a card is written twice on purpose: once behind the state's own selector (`hover:`, `active:`,
 * `data-[status=…]:`) on a real card, and once pinned as plain classes on the sample of the state key. A Tailwind
 * class has to appear whole in a source file, so the two cannot be built from one string; the end-to-end spec compares
 * the colours of each sample with those of a real card in the same state.
 */

/** The scroller that holds the columns: it scrolls sideways where the columns do not fit (a phone). */
export const BOARD_SCROLLER_CLASS =
  '-mx-4 snap-x snap-mandatory overflow-x-auto px-4 pb-2 data-dragging:snap-none md:-mx-6 md:snap-none md:px-6'

/**
 * The row of columns: side by side at their own width on a phone, where they may differ in height, and three equal
 * columns from 768 px up, which stretch to the tallest so that their bottom edges stand on one line.
 */
export const COLUMNS_CLASS =
  'flex items-start gap-3 md:grid md:grid-cols-3 md:items-stretch'

/**
 * A column: a panel with a heading and its cards. It lights up while a dragged card would land in it.
 *
 * Its corners are concentric with the cards and the drop zone it holds (radius 8 px): the radius of an outer corner is
 * the inner radius plus the inset between them, 8 + 12 (`p-3`) + 1 (the border) = 21 px, so `rounded-[21px]`.
 */
export const COLUMN_CLASS =
  'flex min-h-56 w-[82vw] shrink-0 snap-center flex-col rounded-[21px] border border-white/10 bg-neutral-900/50 p-3 data-target:border-white/70 data-target:bg-neutral-800/60 motion-safe:transition-colors motion-safe:duration-150 md:w-auto md:shrink md:snap-align-none'

/** The place in a column with no cards: a dashed box that becomes the drop target in words and in colour. */
export const EMPTY_SLOT_CLASS =
  'grid min-h-24 place-items-center rounded-lg border border-dashed border-white/25 px-3 text-center text-sm text-neutral-300 data-target:border-white data-target:bg-white/10 data-target:text-neutral-50 motion-safe:transition-colors motion-safe:duration-150'

/** The line that shows where a dragged card would land, drawn above the card it goes in front of: a bar in the gap between rows. */
export const GAP_BEFORE_CLASS =
  'pointer-events-none absolute inset-x-0 -top-1.5 h-1 rounded-full bg-white'

/** The same line when the card would land last: drawn below the last card, in the room its row keeps under it. */
export const GAP_AFTER_CLASS =
  'pointer-events-none absolute inset-x-0 bottom-0.5 h-1 rounded-full bg-white'

/** A card's row in its column: the room under it is its own padding, and the landing line is a bar inside it that takes no room. */
export const CARD_ROW_CLASS = 'relative pb-2'

/**
 * A card: a button at least 56 px tall, so a finger has a 44 px target. Rest is the base; hover, press and focus
 * answer a pointer and the keyboard; a locked card (`aria-disabled`) and the statuses that `data-status` names
 * (picked up, dragging, dropped) each look different from rest, and keep that look under a pointer that rests on the
 * card, which is where a pointer is right after a drop: each pairs its look with `hover:` and `active:`, so that it
 * outranks theirs.
 */
export const CARD_CLASS =
  'flex min-h-14 w-full select-none items-stretch gap-2 rounded-lg border border-white/10 bg-neutral-900 text-left text-sm text-neutral-100 hover:border-white/30 hover:bg-neutral-800 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:border-dashed aria-disabled:text-neutral-300 aria-disabled:hover:border-white/10 aria-disabled:hover:bg-neutral-900 aria-disabled:active:border-white/10 aria-disabled:active:bg-neutral-900 aria-disabled:active:[filter:none] data-[status=picked-up]:border-white data-[status=picked-up]:bg-neutral-800 data-[status=picked-up]:hover:border-white data-[status=picked-up]:hover:bg-neutral-800 data-[status=picked-up]:active:brightness-[0.82] data-[status=picked-up]:active:bg-neutral-800 data-[status=dragging]:border-dashed data-[status=dragging]:opacity-70 data-[status=dragging]:hover:border-white/10 data-[status=dragging]:hover:bg-neutral-900 data-[status=dragging]:active:border-white/10 data-[status=dragging]:active:bg-neutral-900 data-[status=dragging]:active:[filter:none] data-[status=dropped]:border-emerald-400 data-[status=dropped]:bg-emerald-950 data-[status=dropped]:hover:border-emerald-400 data-[status=dropped]:hover:bg-emerald-950 data-[status=dropped]:active:border-emerald-400 data-[status=dropped]:active:bg-emerald-950 data-[status=dropped]:active:[filter:none] motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** What a card shows beside its grip: the title and, under it, the word of its status. */
export const CARD_TEXT_CLASS =
  'flex min-w-0 flex-1 flex-col justify-center py-2 pr-3'

/** The word of a card's status (Locked, In hand, Dragging, Dropped): a word, never a colour alone. */
export const STATUS_WORD_CLASS = 'text-xs font-medium text-neutral-300'

/**
 * A card's grip: the part a finger drags by, 32 px wide with a mouse and 44 px on a device with a touch screen. Its
 * `touch-action` is none so that a finger that starts here drags the card, and a finger anywhere else on the card
 * scrolls the page.
 */
export const GRIP_CLASS =
  'flex w-8 shrink-0 cursor-grab touch-none items-center justify-center text-neutral-400 any-pointer-coarse:w-11'

/** The copy of a dragged card that follows the pointer: above everything, and out of the pointer's way. */
export const GHOST_CLASS =
  'pointer-events-none fixed top-0 left-0 z-50 flex items-stretch gap-2 rounded-lg border border-white bg-neutral-800 text-sm text-neutral-50 shadow-2xl shadow-black/60'

/** The pinned look of each state on its sample: the plain classes the real card's selectors apply. */
export const PINNED_CARD_CLASS = {
  rest: 'border-white/10 bg-neutral-900',
  hover: 'border-white/30 bg-neutral-800',
  focus:
    'border-white/10 bg-neutral-900 outline-2 outline-offset-2 outline-white',
  press:
    'border-white/10 bg-neutral-900 [@media(hover:hover)]:border-white/30 [@media(hover:hover)]:bg-neutral-800 brightness-[0.82]',
  disabled: 'border-dashed border-white/10 bg-neutral-900 text-neutral-300',
  dragging: 'border-dashed border-white/10 bg-neutral-900 opacity-70',
  dropped: 'border-emerald-400 bg-emerald-950',
} as const

/**
 * A sample of a card on the key: the base of {@link CARD_CLASS} without its paint, which each pinned state of
 * {@link PINNED_CARD_CLASS} gives whole, so that no two classes of the same property fight over the sample.
 */
export const SAMPLE_CARD_BASE_CLASS =
  'flex min-h-14 w-full items-stretch gap-2 rounded-lg border text-left text-sm text-neutral-100'

/** The pinned look of a column that is the drop target: a small column panel with the corners of {@link COLUMN_CLASS}. */
export const PINNED_TARGET_COLUMN_CLASS =
  'relative flex min-h-24 w-full flex-col justify-center gap-2 rounded-[21px] border border-white/70 bg-neutral-800/60 p-3'
