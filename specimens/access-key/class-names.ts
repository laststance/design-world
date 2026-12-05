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
  'overflow-hidden rounded-xl border border-white/15 bg-neutral-900'

/** The row of menu names. */
export const MENU_BAR_CLASS =
  'flex flex-wrap items-center gap-1 border-b border-white/10 bg-neutral-950 px-2 py-1'

/**
 * A menu name on the bar: 44 px tall, filled while its menu is open (`data-open`), with the keyboard ring on focus.
 */
export const MENU_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-transparent px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:bg-white/20 data-[open=true]:border-white/40 data-[open=true]:bg-white/15 data-[open=true]:hover:bg-white/20 data-[open=true]:active:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The open menu's list, under the bar. */
export const MENU_LIST_CLASS =
  'm-0 flex list-none flex-col gap-0.5 border-b border-white/10 bg-neutral-900 p-2'

/**
 * An item of the open menu: 44 px tall, filled while it holds the highlight (`data-highlighted`), dashed and dim while
 * disabled (`aria-disabled`).
 */
export const MENU_ITEM_CLASS =
  'flex h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-transparent px-3 text-left text-sm text-neutral-100 hover:bg-white/10 active:bg-white/20 data-[highlighted=true]:border-white/60 data-[highlighted=true]:bg-white/15 data-[highlighted=true]:active:bg-white/25 aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-white/20 aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The underline under a mnemonic letter. */
export const MNEMONIC_CLASS = 'underline decoration-2 underline-offset-4'

/** The underline under a mnemonic letter that another item of the same menu also uses: amber, and the note says so. */
export const SHARED_MNEMONIC_CLASS =
  'underline decoration-amber-300 decoration-2 underline-offset-4'

/** The note under an open menu that holds a shared letter. */
export const SHARED_NOTE_CLASS =
  'm-0 border-b border-white/10 bg-amber-300/5 px-3 py-2 text-sm text-neutral-100'

/** The document under the menus. */
export const DOCUMENT_CLASS =
  'flex flex-col gap-1 px-3 py-4 text-sm text-neutral-300'

/** The strip that shows the key seen, the control it reached, and the state. */
export const STRIP_CLASS =
  'grid gap-3 rounded-lg border border-white/10 bg-neutral-900 px-3 py-3 sm:grid-cols-3'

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
