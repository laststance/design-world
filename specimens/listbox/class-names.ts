import { FOOT_FADE_ON_NEUTRAL_950_CLASS } from '../shared/foot-fade-class-names.ts'

/**
 * The Tailwind classes of the listbox specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that an attribute holds (`aria-selected`, `aria-disabled`) is written once: the listbox carries the attribute.
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice, once
 * behind its own selector on the real option and once pinned as plain classes on the sample of the state key.
 */

/** The box of a listbox: a bordered, scrolling list that stops at about six options, so that the scroll shows. */
export const LISTBOX_CLASS = `max-h-64 overflow-y-auto rounded-[11px] border border-white/15 bg-neutral-950 p-1 ${FOOT_FADE_ON_NEUTRAL_950_CLASS}`

/**
 * The shape and looks of one option: 40 px tall with a mouse, 44 px on a device with a touch screen. The chosen option lightens, a
 * disabled option dims and cannot be chosen, and the one with the keyboard's focus takes an inset white outline.
 */
export const OPTION_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 cursor-default select-none items-center gap-2 rounded-md px-3 py-1.5 text-sm text-neutral-100 outline-0 hover:bg-white/10 active:brightness-[0.82] aria-selected:bg-white/15 aria-selected:text-white aria-selected:hover:bg-white/20 aria-selected:active:brightness-[0.82] aria-disabled:text-neutral-500 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-100'

/** The box of a group of options: a little room above it to set it off from the group before. */
export const GROUP_CLASS = 'pt-1 first:pt-0'

/** The heading of a group of options: small and quiet, never a target. */
export const GROUP_LABEL_CLASS =
  'px-3 pt-1 pb-1 text-xs font-medium tracking-wide text-neutral-400'

/** The words at the end of an option that say why it is as it is (not downloaded, always on). */
export const OPTION_DETAIL_CLASS = 'ms-auto ps-3 text-xs text-neutral-400'

/** The shape of an option as the state key holds it still: the real option's, without the pointer's looks. */
export const PINNED_OPTION_SHAPE_CLASS =
  'flex min-h-9 select-none items-center gap-2 rounded-md px-3 py-1.5 text-sm'

/** The pinned looks of an option, one for each state of the key, each the whole look so that no two classes of one property meet. */
export const PINNED_OPTION_CLASS = {
  rest: 'text-neutral-100',
  hover: 'bg-white/10 text-neutral-100',
  focus: 'text-neutral-100 outline-2 -outline-offset-2 outline-white',
  press: 'bg-white/20 text-neutral-100',
  selected: 'bg-white/15 text-white',
  selectedFocus:
    'bg-white/15 text-white outline-2 -outline-offset-2 outline-white',
  disabled: 'text-neutral-500',
} as const

/** The two lists side by side from 768 px, one above the other below it. */
export const LISTS_ROW_CLASS = 'grid gap-4 md:grid-cols-2'

/** The heading above a list. */
export const LIST_HEADING_CLASS = 'mb-2 text-sm font-semibold text-neutral-50'
