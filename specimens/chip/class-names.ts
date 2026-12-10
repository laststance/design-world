/**
 * The Tailwind classes of the chip specimen. Only that specimen loads this file, so a build that shows none of it holds
 * no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real chip, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`aria-pressed`, `disabled`) is written once: the sample carries the same attribute.
 */

/** The shape every chip shares: a pill 40 px tall with a mouse, 44 px on a device with a touch screen. */
export const CHIP_SHAPE_CLASS =
  'relative inline-flex min-h-10 any-pointer-coarse:min-h-11 shrink-0 select-none items-center gap-1.5 rounded-full border px-3 text-sm font-medium'

/**
 * The filter chip's looks. Hover and press answer the pointer; a white outline stands off it for the keyboard; a chip
 * that is selected (`aria-pressed`) fills with a light surface and shows a check mark; a disabled chip dims and takes a
 * dashed edge. Its leading mark always holds its room (`ps-2.5` on the mark side) so toggling never shifts neighbours.
 */
export const FILTER_CHIP_CLASS = `${CHIP_SHAPE_CLASS} ps-2.5 border-white/20 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-white aria-pressed:bg-neutral-100 aria-pressed:text-neutral-950 aria-pressed:hover:bg-white disabled:border-dashed disabled:border-white/15 disabled:bg-transparent disabled:text-neutral-400 disabled:hover:bg-transparent motion-safe:transition-colors motion-safe:duration-150`

/** The empty ring drawn on an unselected filter chip in the same 14px box as its check mark, so toggling never shifts width. */
export const FILTER_RING_CLASS =
  'size-3.5 shrink-0 rounded-full border-2 border-neutral-400'

/**
 * The pinned look of the filter chip in each state the pointer and the keyboard make, for the samples of the state key.
 * Each holds the whole look beside {@link CHIP_SHAPE_CLASS}, so that no two classes of one property meet.
 */
export const PINNED_FILTER_CHIP_CLASS = {
  rest: 'border-white/20 bg-white/5 text-neutral-100',
  hover: 'border-white/20 bg-white/10 text-neutral-100',
  focus:
    'border-white/20 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
  press: 'border-white/20 bg-white/20 text-neutral-100',
  selected: 'border-white bg-neutral-100 text-neutral-950',
  disabled: 'border-dashed border-white/15 bg-transparent text-neutral-400',
} as const

/**
 * The chip that does one thing when it is pressed (a suggestion, an assist): an outlined pill with no fill, so that it
 * never reads as a filter that is on.
 */
export const ACTION_CHIP_CLASS = `${CHIP_SHAPE_CLASS} border-white/30 bg-transparent text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:border-dashed disabled:border-white/15 disabled:text-neutral-400 disabled:hover:bg-transparent motion-safe:transition-colors motion-safe:duration-150`

/** The input chip: a filled pill that holds a value and its remove button; it is not itself a target. */
export const INPUT_CHIP_CLASS = `${CHIP_SHAPE_CLASS} border-white/20 bg-white/10 pe-1.5 text-neutral-50`

/** The empty room a removed input chip keeps while the pointer rests over the field, so the next Remove button never slides under it. */
export const HELD_CHIP_CLASS =
  'inline-block shrink-0 rounded-full border border-dashed border-white/15'

/**
 * The remove button of an input chip: 24 px across, with a stretched `::after` that makes its target 44 px square, so a
 * finger lands on it without a larger chip.
 */
export const REMOVE_BUTTON_CLASS =
  'relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-neutral-300 after:absolute after:-inset-2.5 after:content-[""] hover:bg-white/15 hover:text-white active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The field that holds the input chips and the text box: it shows the keyboard's place while what is inside has the
 * keyboard's focus (`:has(:focus-visible)`), never for a focus that a press gave a chip's remove button.
 */
export const FIELD_CLASS =
  'flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-white/20 bg-neutral-950 p-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white'

/** The text box inside the field: no edge of its own, so the field is the one box a reader sees. */
export const FIELD_INPUT_CLASS =
  'h-10 any-pointer-coarse:h-11 min-w-32 flex-1 bg-transparent px-1 text-sm text-neutral-50 outline-none placeholder:text-neutral-400'

/** What the field says while it holds no chip: quiet text in the place the chips would stand. */
export const FIELD_EMPTY_CLASS = 'px-1 text-sm text-neutral-400'

/** The list of dishes the filter chips narrow down. */
export const DISH_LIST_CLASS =
  'divide-y divide-white/10 rounded-lg border border-white/10'

/** The box that stands in the list's place when no dish matches: dashed, with a sentence. */
export const NO_MATCH_CLASS =
  'grid min-h-20 place-items-center rounded-lg border border-dashed border-white/25 px-3 text-center text-sm text-neutral-300'

/** The small heading of one group of chips. */
export const GROUP_HEADING_CLASS = 'text-sm font-semibold text-neutral-50'
