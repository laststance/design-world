/**
 * The Tailwind classes of the menu specimens of this batch (dropdown menu, pull-down button, account menu). Only those
 * specimens load this file, so a build that shows none of them holds no rule of these classes
 * (`class-names.ts` says why).
 *
 * A look that a Base UI part marks with a `data-` attribute (`data-highlighted`, `data-disabled`, `data-checked`,
 * `data-popup-open`) is written once: the pinned sample of the state key carries the same attribute, so the sample and
 * the real part cannot drift apart. A look that only the pointer or the keyboard makes (`hover:`, `active:`) is written
 * twice, once behind its own selector and once pinned, in each specimen's own class file.
 */

/** The surface of a menu's popup: a panel under its button with a soft shadow that eases in and out. */
export const MENU_POPUP_CLASS =
  'min-w-52 max-w-[calc(100vw-1.5rem)] origin-(--transform-origin) rounded-xl border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[opacity,scale] motion-safe:duration-150 motion-safe:ease-out'

/**
 * The shape and the highlight every menu item shares: 40 px tall with a mouse, 44 px on a device with a touch screen. The item the
 * keyboard or the pointer is on (`data-highlighted`) lightens and takes an inset outline, and a disabled item
 * (`data-disabled`) dims and cannot be chosen, though the keys still stop on it.
 */
const ITEM_BASE_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 cursor-default select-none items-center gap-2 rounded-lg px-3 py-1.5 outline-0 data-disabled:pointer-events-none data-disabled:text-neutral-500 data-highlighted:bg-white/10 data-highlighted:outline-2 data-highlighted:-outline-offset-2 data-highlighted:outline-white/70 motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** A menu item that does something: neutral text. */
export const MENU_ITEM_CLASS = `${ITEM_BASE_CLASS} text-neutral-100 data-highlighted:text-white data-highlighted:active:brightness-[0.82]`

/** A menu item that cannot be undone: rose text and a rose highlight, set apart by a separator above it. */
export const MENU_DESTRUCTIVE_ITEM_CLASS = `${ITEM_BASE_CLASS} text-rose-300 data-highlighted:bg-rose-500/20 data-highlighted:text-rose-200 data-highlighted:active:brightness-[0.82]`

/** The thin line that splits one group of items from the next. */
export const MENU_SEPARATOR_CLASS = 'mx-1 my-1 h-px bg-white/10'

/** The label of a group of items: small, quiet, never a target. */
export const MENU_GROUP_LABEL_CLASS =
  'px-3 pt-1.5 pb-1 text-xs font-medium tracking-wide text-neutral-400'

/** The place at the start of a checkbox or radio item where its mark stands, so that labels line up whether marked or not. */
export const MENU_MARK_CLASS =
  'inline-flex size-4 shrink-0 items-center justify-center text-neutral-50'

/** The shortcut at the end of an item: quiet text that pushes to the right edge. */
export const MENU_SHORTCUT_CLASS =
  'ms-auto ps-4 text-xs text-neutral-400 data-highlighted:text-neutral-200'

/** The shape of the button that opens a menu: 40 px tall with a mouse, 44 px on a device with a touch screen. */
export const MENU_TRIGGER_SHAPE_CLASS =
  'relative inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium'

/**
 * The button that opens a menu: the site's quiet button, a step lighter while its menu is open (`data-popup-open`, and
 * lighter again under the pointer, darker while pressed), with the focus ring the site's controls share. Only a look the
 * menu itself marks is added here.
 */
export const MENU_TRIGGER_CLASS = `${MENU_TRIGGER_SHAPE_CLASS} border-white/15 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-popup-open:border-white/60 data-popup-open:bg-white/20 data-popup-open:hover:bg-white/25 data-popup-open:active:border-white/15 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.82] motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150`

/** The line under the live controls that says in words what the last action did (a live region). */
export const STATUS_LINE_CLASS =
  'min-h-6 rounded-md border border-white/10 bg-neutral-950 px-3 py-1 text-sm text-neutral-200'

/** The word the status line starts with, so a screen reader hears what the line is of. */
export const STATUS_LABEL_CLASS = 'font-medium text-neutral-400'

/**
 * The pinned look of the menu's button in each state the pointer, the keyboard and the open menu make, for the samples
 * of the state key. Each holds the whole look (border, surface, text) beside {@link MENU_TRIGGER_SHAPE_CLASS}, so that no
 * two classes of one property meet on a sample.
 */
export const PINNED_MENU_TRIGGER_CLASS = {
  rest: 'border-white/15 bg-white/5 text-neutral-100',
  hover: 'border-white/15 bg-white/10 text-neutral-100',
  focus:
    'border-white/15 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
  press:
    'border-white/15 bg-white/5 [@media(hover:hover)]:bg-white/10 text-neutral-100 brightness-[0.82]',
  open: 'border-white/60 bg-white/20 text-neutral-100',
} as const

/** A menu's popup as the state key holds it still: the surface without a position, as wide as its sample's column. */
export const PINNED_MENU_POPUP_CLASS =
  'w-full rounded-xl border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/**
 * The room a menu's button gives up on its icon's side when the chevron comes after the words (Options, Edit): 2px
 * less than the words' side, because an icon is a mark and not text (`pr-2.5` is 10px against
 * {@link MENU_TRIGGER_SHAPE_CLASS}'s `px-3`, 12px). It goes beside the shape on the real button and on its samples.
 */
export const MENU_TRIGGER_ICON_LAST_CLASS = 'pr-2.5'
