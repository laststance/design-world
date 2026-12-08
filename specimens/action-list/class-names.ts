/**
 * The Tailwind classes of the action list specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that an attribute holds (`aria-selected`, `aria-disabled`, `aria-busy`) is written once: the item carries the
 * attribute. A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice,
 * once behind its own selector on the real item and once pinned as plain classes on the sample of the state key.
 */

/** The surface of the list: a panel of the kind that a menu, a side sheet or a page holds. */
export const LIST_CLASS =
  'rounded-[10px] border border-white/10 bg-neutral-900 p-1 text-sm'

/** A group of items: a line above it, except for the first group, which opens the list. */
export const GROUP_CLASS =
  'mt-1 border-t border-white/10 pt-1 first:mt-0 first:border-t-0 first:pt-0'

/** The heading of a group: small and quiet, never a target. */
export const GROUP_LABEL_CLASS =
  'px-3 pt-1.5 pb-1 text-xs font-medium tracking-wide text-neutral-400'

/** The shape every item shares: 44 px tall at least, the picture and the words in a row, whether button or option. */
const ITEM_SHAPE_CLASS =
  'flex min-h-11 w-full items-start gap-3 rounded-[5px] px-3 py-2 text-start text-sm outline-0'

/**
 * An item that does something or can be chosen: a lighter surface under the pointer, a white outline inside it for the
 * keyboard, a lighter surface when chosen, dim text when it is off.
 */
export const ITEM_CLASS = `${ITEM_SHAPE_CLASS} cursor-default select-none text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-selected:bg-white/15 aria-disabled:text-neutral-500 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-100`

/** The item that destroys: rose text and a rose surface under the pointer. */
export const DANGER_ITEM_CLASS = `${ITEM_SHAPE_CLASS} cursor-default select-none text-rose-300 hover:bg-rose-500/20 hover:text-rose-200 active:brightness-[0.82] aria-disabled:text-neutral-500 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-100`

/** The words of an item: the label, and under it the description. */
export const ITEM_TEXT_CLASS = 'flex min-w-0 flex-1 flex-col gap-0.5'

/** The line under a label that says more. */
export const DESCRIPTION_CLASS = 'text-xs text-neutral-300'

/** The words at the end of an item: a shortcut, a count, a note. */
export const TRAILING_CLASS = 'ms-auto ps-2 text-xs text-neutral-300'

/** The ring of an item that is at work: a spinner while motion is allowed, a still ring otherwise. */
export const SPINNER_CLASS =
  'mt-0.5 size-4 shrink-0 rounded-full border-2 border-white/25 border-t-white motion-safe:animate-spin'

/** The shape of an item as the state key holds it still. */
export const PINNED_ITEM_SHAPE_CLASS = ITEM_SHAPE_CLASS

/** The pinned looks of an item, one for each state of the key, each the whole look so that no two classes of one property meet. */
export const PINNED_ITEM_CLASS = {
  rest: 'text-neutral-100',
  hover: 'bg-white/10 text-neutral-100',
  focus: 'text-neutral-100 outline-2 -outline-offset-2 outline-white',
  press: 'bg-white/20 text-neutral-100',
  selected: 'bg-white/15 text-neutral-100',
  disabled: 'text-neutral-500',
  danger: 'bg-rose-500/20 text-rose-300',
} as const
