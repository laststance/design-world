/**
 * The Tailwind classes of the pull-down button specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that a Base UI part marks with a `data-` attribute (`data-popup-open`, `data-disabled`, `data-highlighted`)
 * is written once: the pinned sample of the state key carries the same attribute. A look that only the pointer or the
 * keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on purpose, once behind its own selector on
 * the real button and once pinned as plain classes on the sample, because a Tailwind class has to appear whole in a
 * source file.
 */

/**
 * The shape of the pull-down button: 40 px tall with a mouse, 44 px on a device with a touch screen.
 * Its chevron comes last, so the chevron's side (`pr-2.5`) has 2px less room than the words' side (`pl-3`).
 */
export const PULL_DOWN_SHAPE_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 shrink-0 select-none items-center justify-center gap-1.5 rounded-md border pl-3 pr-2.5 text-[13px] font-medium'

/**
 * The pull-down button's looks: a raised grey surface that lightens under the pointer and while its menu is open, a
 * white outline for the keyboard, and a flat dim look when the button is disabled (the folder is locked).
 */
export const PULL_DOWN_CLASS = `${PULL_DOWN_SHAPE_CLASS} border-white/10 bg-neutral-700 text-neutral-50 hover:bg-neutral-600 active:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-popup-open:bg-neutral-500 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.82] data-disabled:border-dashed data-disabled:bg-neutral-800 data-disabled:text-neutral-400 data-disabled:hover:bg-neutral-800 motion-safe:transition-colors motion-safe:duration-150`

/**
 * The pinned look of the button in each state the pointer and the keyboard make, for the samples of the state key.
 * Each holds the whole look beside {@link PULL_DOWN_SHAPE_CLASS}, so that no two classes of one property meet.
 */
export const PINNED_PULL_DOWN_CLASS = {
  rest: 'border-white/10 bg-neutral-700 text-neutral-50',
  hover: 'border-white/10 bg-neutral-600 text-neutral-50',
  focus:
    'border-white/10 bg-neutral-700 text-neutral-50 outline-2 outline-offset-2 outline-white',
  open: 'border-white/10 bg-neutral-500 text-neutral-50',
} as const

/**
 * The popup of the New menu: a darker grey panel with a thin edge, narrower type than the web menus use. Its corner is
 * 11 px, the item's 6 px plus the 5 px of padding and edge between them, so that a highlighted item is concentric with it.
 */
export const PULL_DOWN_POPUP_CLASS =
  'min-w-52 max-w-[calc(100vw-1.5rem)] origin-(--transform-origin) rounded-[11px] border border-white/15 bg-neutral-800 p-1 text-[13px] text-neutral-50 shadow-[0_12px_36px_rgb(0_0_0/0.6)] outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-100'

/** The popup as the state key holds it still. */
export const PINNED_PULL_DOWN_POPUP_CLASS =
  'w-full rounded-[11px] border border-white/15 bg-neutral-800 p-1 text-[13px] text-neutral-50 shadow-[0_12px_36px_rgb(0_0_0/0.6)]'

/**
 * One command of the menu: 28 px tall, 44 px on a touch screen. The highlighted one (`data-highlighted`) fills with the
 * accent and draws an outline inside it; a disabled one (`data-disabled`) dims and cannot be chosen, though the keys still stop on it.
 */
export const PULL_DOWN_ITEM_CLASS =
  'flex min-h-7 any-pointer-coarse:min-h-11 cursor-default select-none items-center gap-3 rounded-md px-2.5 py-1 text-neutral-50 outline-0 data-disabled:pointer-events-none data-disabled:text-neutral-500 data-highlighted:bg-sky-700 data-highlighted:text-white data-highlighted:outline-2 data-highlighted:-outline-offset-2 data-highlighted:outline-white/70'

/** The shortcut at the end of a command: quiet text that pushes to the right edge. */
export const PULL_DOWN_SHORTCUT_CLASS =
  'ms-auto ps-6 text-xs text-neutral-300 data-highlighted:text-white'

/** The thin line that splits the commands that make something from the ones that bring something in. */
export const PULL_DOWN_SEPARATOR_CLASS = 'mx-1 my-1 h-px bg-white/15'

/**
 * The window the button lives in: a dark panel with rounded corners, a title bar, a toolbar and a list. Its corner is
 * 10 px, under the 12 px of the card that holds it and over the 8 px of the empty list inside it.
 */
export const WINDOW_CLASS =
  'overflow-hidden rounded-[10px] border border-white/15 bg-neutral-900'

/** The title bar of the window: the three dots on the left, the name of the folder beside them. */
export const TITLE_BAR_CLASS =
  'flex items-center gap-3 border-b border-white/10 bg-neutral-800 px-3 py-2'

/** The toolbar under the title bar: the pull-down button and the lock toggle. */
export const TOOLBAR_CLASS =
  'flex flex-wrap items-center gap-2 border-b border-white/10 bg-neutral-900 px-3 py-2'

/** The lock toggle: a quiet button that is lighter while it is on (`aria-pressed`). */
export const LOCK_TOGGLE_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-white/15 bg-transparent px-3 text-[13px] font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-white/60 aria-pressed:bg-white/15 motion-safe:transition-colors motion-safe:duration-150'

/** The place the list shows while the folder is empty: a dashed box with a sentence. */
export const EMPTY_LIST_CLASS =
  'm-3 grid min-h-20 place-items-center rounded-lg border border-dashed border-white/25 px-3 text-center text-[13px] text-neutral-300'
