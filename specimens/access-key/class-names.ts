/**
 * The Tailwind classes of the access key specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `focus-visible:`) is written on the real control; a look that
 * a state holds (`data-open`, `data-highlighted`, `aria-disabled`) is written once and the pinned sample carries the same
 * attribute.
 */

/** The window of the made-up text editor: the menu bar, the open menu and the document. */
export const WINDOW_CLASS =
  'overflow-hidden rounded-2xl border border-white/15 bg-neutral-900'

/** The row of menu names. */
export const MENU_BAR_CLASS =
  'flex flex-wrap items-center gap-1 border-b border-white/10 bg-neutral-950 px-2 py-1'

/**
 * A menu name on the bar: 44 px tall, filled while its menu is open (`data-open`), with the keyboard ring on focus.
 */
export const MENU_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-transparent px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] data-[open=true]:border-white/40 data-[open=true]:bg-white/15 data-[open=true]:hover:bg-white/20 data-[open=true]:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The room under the bar: one grid cell that holds the document and every menu's panel at once. The window is as tall as
 * the tallest of them whichever menu is open, so nothing under the window moves when a menu opens, switches or closes,
 * and the open panel (`z-10`) lies over the document and never past the window's edge.
 */
export const MENU_ROOM_CLASS = 'grid'

/** One menu's panel, its list and its note: in the room's one cell, right under the bar, over the document. */
export const MENU_PANEL_CLASS =
  'relative z-10 col-start-1 row-start-1 self-start border-b bg-neutral-900'

/**
 * The look of the panel of the open menu: the colour of the edge under it (every panel has the edge's 1 px, so that the
 * tallest one is as tall open as shut) and a shadow on the document it lies over.
 */
export const MENU_PANEL_OPEN_CLASS = 'border-white/20 shadow-lg shadow-black/60'

/** The look of a panel that is not open: it still takes its room in the cell, and shows and answers nothing. */
export const MENU_PANEL_CLOSED_CLASS = 'invisible'

/** The open menu's list, under the bar. */
export const MENU_LIST_CLASS = 'm-0 flex list-none flex-col gap-0.5 p-2'

/**
 * An item of the open menu: 44 px tall, filled while it holds the highlight (`data-highlighted`), dashed and dim while
 * disabled (`aria-disabled`).
 */
export const MENU_ITEM_CLASS =
  'flex h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-transparent px-3 text-left text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] data-[highlighted=true]:border-white/60 data-[highlighted=true]:bg-white/15 data-[highlighted=true]:active:brightness-[0.82] aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-white/20 aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The underline under a mnemonic letter. */
export const MNEMONIC_CLASS = 'underline decoration-2 underline-offset-4'

/** The underline under a mnemonic letter that another item of the same menu also uses: amber, and the note says so. */
export const SHARED_MNEMONIC_CLASS =
  'underline decoration-amber-300 decoration-2 underline-offset-4'

/** The note under an open menu that holds a shared letter. */
export const SHARED_NOTE_CLASS =
  'm-0 border-t border-white/10 bg-amber-300/5 px-3 py-2 text-sm text-neutral-100'

/** The document, in the room's one cell under the menus' panels: an open menu lies over it. */
export const DOCUMENT_CLASS =
  'col-start-1 row-start-1 flex flex-col gap-1 self-start px-3 py-4 text-sm text-neutral-300'

/** The strip that shows the key seen, the control it reached, and the state. */
export const STRIP_CLASS =
  'grid gap-3 rounded-lg border border-white/10 bg-neutral-900 px-3 py-3 sm:grid-cols-3'

/**
 * The sentence of the strip, which a live region says. It keeps the room of its longest sentence (the one that names a
 * shared letter: three lines in a window of 342 px, two at 390 px and up to 1023 px, one from 1024 px), so that a key
 * that changes the sentence moves none of the keys under the strip. Below 640 px it keeps three lines, whatever the
 * width, so that no width between 342 px and 640 px is left to a guess.
 */
export const STRIP_MESSAGE_CLASS =
  'min-h-[3lh] text-sm text-neutral-100 sm:col-span-3 sm:min-h-[2lh] lg:min-h-0'

/** The key seen, in a box as tall as a key cap, so that the first key pressed does not make the strip taller. */
export const STRIP_SEEN_CLASS = 'flex min-h-7 items-center'

/** The small name of a part of the strip. */
export const STRIP_LABEL_CLASS =
  'text-xs font-semibold tracking-wide text-neutral-400 uppercase'

/** A key cap: the key as it is printed. */
export const KEYCAP_CLASS =
  'inline-flex min-h-7 min-w-7 items-center justify-center rounded-md border border-white/30 border-b-2 bg-neutral-800 px-2 font-mono text-xs font-semibold text-neutral-50'

/** The row of key caps. */
export const KEYCAPS_CLASS = 'flex flex-wrap items-center gap-1'

/** The row of on-screen keys. */
export const KEYPAD_CLASS = 'flex flex-wrap items-center gap-2'

/** A chip on a pinned sample: a control of the editor drawn small, in the look that the sample's state gives it. */
export const SAMPLE_CHIP_BASE_CLASS =
  'inline-flex h-7 items-center rounded-md border px-2 text-xs font-medium'

/** The look of a chip on a pinned sample. */
export const SAMPLE_CHIP_CLASS = {
  plain: 'border-transparent bg-white/5 text-neutral-100',
  open: 'border-white/40 bg-white/15 text-neutral-50',
  highlight: 'border-white/60 bg-white/15 text-neutral-50',
  dashed: 'border-dashed border-white/25 text-neutral-400',
  done: 'border-emerald-300/50 bg-emerald-300/10 text-emerald-200',
} as const

/** A pinned sample of the strip: the keys, the control reached, and the chips. */
export const SAMPLE_BOX_CLASS = 'flex flex-col gap-2'
