/**
 * The Tailwind classes of the tooltip specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real button, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`aria-pressed`, `aria-disabled`) is written once: the sample carries the same attribute.
 */

/** What every look of the toolbar's buttons shares, whatever their width: the shape's corners and the type. */
const BUTTON_SHAPE_CLASS =
  'inline-flex shrink-0 select-none items-center justify-center rounded-md border text-sm font-semibold'

/**
 * The looks of the toolbar's buttons. Hover and press answer the pointer; a white outline stands off the button while
 * the keyboard is on it; `aria-pressed` (a toggle that is on) fills it; `aria-disabled` (a button that is off but still
 * focusable, so its tooltip can say why) dims it and takes the hover away.
 */
const BUTTON_LOOK_CLASS =
  'border-white/15 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-white/60 aria-pressed:bg-white/20 aria-disabled:border-dashed aria-disabled:text-neutral-400 aria-disabled:hover:bg-white/5 aria-disabled:active:bg-white/5 motion-safe:transition-colors motion-safe:duration-150'

/** The shape of the toolbar's icon button: 40 px square with a mouse, 44 px on a device with a touch screen. */
export const ICON_BUTTON_SHAPE_CLASS = `${BUTTON_SHAPE_CLASS} size-10 any-pointer-coarse:size-11`

/** The toolbar's icon button, with every look the pointer, the keyboard and the attributes give it. */
export const ICON_BUTTON_CLASS = `${ICON_BUTTON_SHAPE_CLASS} ${BUTTON_LOOK_CLASS}`

/**
 * The pinned look of the icon button in each state the pointer and the keyboard make, for the samples of the state key.
 * Each holds the whole look (border, surface, text) beside {@link ICON_BUTTON_SHAPE_CLASS}, so that no two classes of one
 * property meet on a sample.
 */
export const PINNED_ICON_BUTTON_CLASS = {
  rest: 'border-white/15 bg-white/5 text-neutral-100',
  hover: 'border-white/15 bg-white/10 text-neutral-100',
  focus:
    'border-white/15 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
  press: 'border-white/15 bg-white/20 text-neutral-100',
  on: 'border-white/60 bg-white/20 text-neutral-100',
  off: 'border-dashed border-white/15 bg-white/5 text-neutral-400',
} as const

/** The shape of a text button on the box's edges (Archive, Trash): 40 px tall with room for a word. */
export const EDGE_BUTTON_SHAPE_CLASS = `${BUTTON_SHAPE_CLASS} h-10 any-pointer-coarse:h-11 px-3`

/** A text button on the box's edges: the icon button's looks with room for a word. */
export const EDGE_BUTTON_CLASS = `${EDGE_BUTTON_SHAPE_CLASS} ${BUTTON_LOOK_CLASS}`

/** A quiet text button for the controls under the toolbar (Save note, Reset): 40 px tall with a mouse, 44 px on a touch screen. */
export const PLAIN_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The tooltip's popup: a small light label with no border, so that it reads as a label of the button and never as a
 * panel. It eases in and out (`data-starting-style`, `data-ending-style`) only where motion is welcome.
 */
export const TOOLTIP_POPUP_CLASS =
  'max-w-64 rounded-md bg-neutral-100 px-2.5 py-1.5 text-xs font-medium text-neutral-950 shadow-[0_8px_24px_rgb(0_0_0/0.5)] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-150'

/** The same label pinned in the state key, where no popup positions it. */
export const PINNED_TOOLTIP_CLASS =
  'w-fit max-w-full rounded-md bg-neutral-100 px-2.5 py-1.5 text-xs font-medium text-neutral-950 shadow-[0_8px_24px_rgb(0_0_0/0.5)]'

/** The box whose edges the tooltips of the two edge buttons must stay inside; flex keeps the buttons clear of the note at every width. */
export const EDGE_BOX_CLASS =
  'relative flex min-h-36 flex-col justify-between gap-2 overflow-clip rounded-lg border border-dashed border-white/25 bg-neutral-950 p-2'
