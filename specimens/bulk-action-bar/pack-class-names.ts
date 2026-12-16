/**
 * The Tailwind classes of the five bulk-selection variants (toolbar swap, floating bar, sticky header, inspector, smart
 * select). Only those specimens load this file, so a build that shows none of them holds no rule of these classes
 * (`../shared/class-names.ts` says why). The classes of the check box, the action buttons and the bar are the parcel
 * list's, in `class-names.ts`.
 */

/** The list of packs: a column of rows with a line between them. */
export const PACK_LIST_CLASS =
  'flex flex-col rounded-lg border border-white/10 bg-neutral-900/40'

/** One row: 56 px tall at least, lighter while it is ticked, with a white edge so that the state is never colour alone. */
export const PACK_ROW_CLASS =
  'group relative flex min-h-14 items-center gap-3 border-b border-l-2 border-white/10 border-l-transparent px-2 last:border-b-0 data-selected:border-l-white data-selected:bg-white/10 motion-safe:transition-colors motion-safe:duration-150'

/** The cell of a row's check box: wide enough for the 48 px target of the box. */
export const PACK_CHECK_CELL_CLASS = 'flex w-10 shrink-0 justify-center'

/** A check box that stays out of sight until the pointer is on its row or the keyboard is inside it. */
export const PACK_CHECK_HIDDEN_CLASS =
  'opacity-0 group-hover:opacity-100 [.group:focus-within_&]:opacity-100 any-pointer-coarse:opacity-100 motion-safe:transition-opacity motion-safe:duration-150'

/** A check box of a row that is shown. */
export const PACK_CHECK_SHOWN_CLASS = 'opacity-100'

/** The name of a pack. */
export const PACK_NAME_CLASS = 'text-sm font-medium text-neutral-50'

/** The words under a pack's name: its shelf and its link. */
export const PACK_META_CLASS = 'text-xs text-neutral-300'

/** The tag of a locked pack: a word with an outline. */
export const PACK_TAG_CLASS =
  'rounded border border-white/30 px-1.5 py-0.5 text-xs text-neutral-100'

/** The search field and the shelf filter of the toolbar: 40 px tall, 44 on a touch screen. */
export const PACK_FIELD_CLASS =
  'h-10 any-pointer-coarse:h-11 rounded-md border border-white/20 bg-neutral-900 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The toolbar: the search, the shelf filter and, in some variants, the master check box, on one line. */
export const PACK_TOOLBAR_CLASS = 'flex min-h-14 items-center gap-2'

/**
 * The row that swaps: the master check box, then either the toolbar's fields or the count and the actions. Below 768 px
 * it has two lines in both of its states (the search and the shelf, or the count and the actions), so that its height is
 * the same and nothing under it moves; from 768 px it has one. Its padding (8 px, 9 with the border) is as wide as its
 * corner, so that the fields' corners (6 px) only have to be smaller than the row's.
 */
export const PACK_SWAP_ROW_CLASS =
  'flex min-h-14 flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-neutral-900 p-2'

/** The words of the swapped row: as tall as a control, so that the row's first line keeps the search's height. */
export const PACK_SWAP_TEXT_CLASS =
  'flex h-10 any-pointer-coarse:h-11 min-w-0 flex-1 flex-col justify-center'

/** The count, or the delete question, of the swapped row. */
export const PACK_SWAP_COUNT_CLASS =
  'text-sm leading-5 font-semibold text-neutral-50 tabular-nums'

/** What the delete will do, under its question in the swapped row. */
export const PACK_SWAP_NOTE_CLASS = 'text-xs leading-4 text-neutral-300'

/** The actions of the swapped row: the row's second line below 768 px, and part of its one line from there. */
export const PACK_SWAP_ACTIONS_CLASS =
  'flex items-center gap-2 max-md:basis-full md:contents'

/** The column of a bulk-selection page: the title, the sentence, the list and the key, with room at the sides. */
export const PACK_PAGE_CLASS =
  'mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-6 text-neutral-100 md:px-6'

/** The sentence under the page's title: 16 px, and at most 38 rem wide. */
export const PACK_LEAD_CLASS = 'max-w-[38rem] text-base text-neutral-300'

/** The header of a sticky list: it stays at the top of the scroll area under the toolbar. */
export const PACK_STICKY_HEADER_CLASS =
  'sticky top-14 z-10 flex min-h-14 flex-wrap items-center gap-2 border-b border-white/10 bg-neutral-950 px-2 py-1'

/**
 * The empty part of the sticky header's row while Delete asks below 768 px: it keeps the answers at the row's end, and
 * the row's first line as tall as the header's one line at rest ({@link PACK_STICKY_HEADER_CLASS}: its 56 px less its
 * 4 px of padding at either side and its 1 px line), so that the answers stand where the actions stood. With the
 * question's words on a line of their own under it, the first line closed up to its buttons, and Cancel stood 3.5 px
 * over where Delete stood, 1.5 px on a touch screen (#1111).
 */
export const PACK_STICKY_HEADER_SPACER_CLASS =
  'min-h-[calc(3.5rem-9px)] flex-1 md:hidden'

/** The toolbar that stays at the top of the scroll area, over the sticky header. */
export const PACK_STICKY_TOOLBAR_CLASS =
  'sticky top-0 z-20 flex h-14 items-center gap-2 bg-neutral-950'

/**
 * The scroll area under the sticky toolbar: its top scroll padding is the toolbar's own inset (0), not the document's
 * 64px. Chromium and WebKit scroll a focused control out of a scroller's top padding, and the search field of the stuck
 * toolbar stands 8px under the area's top: a Tab, a press or a tap on it took the scrolled list back to its top (#959).
 * The `!` is needed: the document's rule stands outside Tailwind's layers.
 */
export const PACK_STICKY_SCROLLER_CLASS = 'scroll-pt-0!'

/**
 * The rows under the sticky toolbar and header: a focus brings a row in 64px down, the room the document's 64px gave it
 * before the area's own top padding went to 0 ({@link PACK_STICKY_SCROLLER_CLASS}), so a row lands where it did. It
 * holds the rows in a box of no layout of its own (`contents`).
 */
export const PACK_STICKY_ROWS_CLASS = 'contents [&_*]:scroll-mt-16'

/** The sort button of a header: the word "Name" and an arrow, which takes 2px less room on its side than the word does. */
export const PACK_SORT_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 items-center gap-1 rounded-md pl-2 pr-1.5 text-xs font-semibold tracking-wide text-neutral-200 uppercase hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The count of a header, at its right edge. */
export const PACK_COUNT_RIGHT_CLASS =
  'ml-auto text-xs text-neutral-300 tabular-nums'

/**
 * The chip that says which search and shelf the count belongs to while the toolbar is swapped. It is one line of 16 px,
 * and a search that is longer than the room is cut with an ellipsis (its words are the chip's `title`).
 */
export const PACK_CONTEXT_CHIP_CLASS =
  'min-w-0 max-w-full self-start truncate rounded-full border border-white/20 px-2 py-px text-xs leading-4 text-neutral-200 md:self-auto'

/** The banner of the smart select: one line over the list, with two buttons. */
export const PACK_BANNER_CLASS =
  'flex flex-wrap items-center gap-2 rounded-lg border border-white/20 bg-neutral-800 px-3 py-2 text-sm text-neutral-50'

/** The underline that makes a text button read as one. */
export const PACK_UNDERLINED_CLASS = 'underline underline-offset-4'

/** The name of the key beside a button's words, such as Esc: an inline block, so that the button's underline stops short of it. */
export const PACK_KEY_HINT_CLASS =
  'inline-block pl-2 text-xs font-normal text-neutral-300'

/** A text button of a banner or a status line: 44 px on a touch screen, with an underline so that it reads as a button. */
export const PACK_TEXT_BUTTON_CLASS = `${PACK_UNDERLINED_CLASS} inline-flex h-10 any-pointer-coarse:h-11 items-center rounded-md px-2 text-sm font-medium text-neutral-50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`

/** The word Clear with the key it answers to, in a sample of the state key: the text button's box, less its pointer and keyboard looks. */
export const PACK_SAMPLE_CLEAR_CLASS = `${PACK_UNDERLINED_CLASS} inline-flex h-10 any-pointer-coarse:h-11 items-center rounded-md px-2 text-sm font-medium text-neutral-50`

/** The inspector's row: a pack the pointer or the keyboard can select, with no check box. */
export const PACK_OPTION_CLASS =
  'flex min-h-14 cursor-default select-none items-center gap-3 border-b border-l-2 border-white/10 border-l-transparent px-3 outline-0 last:border-b-0 max-md:scroll-mb-56 hover:bg-white/5 active:brightness-[0.82] aria-selected:border-l-white aria-selected:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/**
 * The inspector: the panel beside the list that says what the selection is and what can be done to it. From 768 px it is
 * a column beside the list. Below 768 px it is a sheet at the foot of the window (`sticky`), so that the result of a tap
 * on a pack is in sight where the finger is, however far down the list the pack stands; it is at most half the window
 * high, and scrolls inside itself beyond that.
 */
export const PACK_INSPECTOR_CLASS =
  'flex flex-col gap-2 rounded-lg border border-white/10 bg-neutral-900 p-3 md:min-h-48 md:gap-3 max-md:sticky max-md:bottom-2 max-md:z-10 max-md:max-h-[50dvh] max-md:overflow-y-auto max-md:shadow-[0_8px_32px_rgb(0_0_0/0.7)]'

/** The status line under the inspector's list. Its count changes in place with every pack selected, so its figures are tabular. */
export const PACK_STATUS_LINE_CLASS =
  'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-white/10 bg-neutral-950 px-3 py-1 text-xs text-neutral-300 tabular-nums'

/** The small remove button of an inspector's member row: a cross with a 44 px target. */
export const PACK_REMOVE_CLASS =
  'relative inline-flex size-6 shrink-0 items-center justify-center rounded text-neutral-200 after:absolute after:-inset-2.5 after:content-[""] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The layout of the inspector's page: the list and the inspector side by side from 768 px up, one over the other below. */
export const PACK_SPLIT_CLASS =
  'grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_18rem]'
