/**
 * The Tailwind classes of the address finder specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that a
 * `data-` or `aria-` attribute holds (`aria-selected` on an option, `data-active` on its sample) is written for each.
 */

/** The finder block: the label, the input with its list, the examples. */
export const FINDER_CLASS = 'flex flex-col gap-2'

/** The label above the finder's input. */
export const LABEL_CLASS = 'text-sm font-medium text-neutral-50'

/** The sentence under a label that says what to type. */
export const HINT_CLASS = 'text-xs text-neutral-300'

/** The box the input and its list stand in; the list is placed against it. */
export const ANCHOR_CLASS = 'relative'

/**
 * Every text control of the specimen: 44 px tall, a quiet border that lightens under the pointer, a white outline off
 * its edge while it has the keyboard.
 */
export const INPUT_CLASS =
  'block h-11 w-full rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The list of matches: a panel against the input's bottom edge, drawn over what is under it so that the page does not
 * shift when it opens or shuts.
 */
export const LISTBOX_CLASS =
  'absolute top-full right-0 left-0 z-10 mt-1 overflow-hidden rounded-md border border-white/30 bg-neutral-800 shadow-lg shadow-black/50'

/**
 * One match: 56 px tall. The highlighted one (`aria-selected`) has a white bar at its left and a lighter surface, so
 * that the colour is not the only sign.
 */
export const OPTION_CLASS =
  'flex min-h-14 cursor-pointer flex-col justify-center border-l-4 border-transparent px-3 py-1.5 hover:bg-white/10 aria-selected:border-white aria-selected:bg-white/15 motion-safe:transition-colors motion-safe:duration-150'

/** The street line of a match. */
export const OPTION_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The town and postcode line of a match. */
export const OPTION_DETAIL_CLASS = 'text-xs text-neutral-300'

/** The row of example queries. */
export const EXAMPLES_CLASS =
  'flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow'

/** The word before the examples. */
export const EXAMPLES_LABEL_CLASS = 'text-xs text-neutral-300'

/** An example query or the by-hand button: a quiet button 44 px tall. */
export const QUIET_ACTION_CLASS =
  'inline-flex h-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-3 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The notice that stands under the input when the finder found nothing. */
export const NONE_FOUND_CLASS =
  'rounded-md border border-dashed border-amber-300/70 bg-amber-950/30 px-3 py-2 text-sm text-neutral-100'

/** The fieldset of the structured fields: two columns from 768 px up. */
export const FIELDS_CLASS = 'grid gap-3 md:grid-cols-2'

/** One structured field with its label. */
export const FIELD_CLASS = 'flex min-w-0 flex-col gap-1.5'

/** The line that says where the fields' values came from. */
export const NOTE_CLASS = 'text-xs font-medium text-neutral-300 md:col-span-2'

/** The look of a control in a state that follows the keyboard, for the state key. */
export const PINNED_FOCUS_CLASS = 'outline-2 outline-offset-2 outline-white'

/** A sample of an input in the state key: a box as tall as the real one. */
export const SAMPLE_INPUT_CLASS =
  'flex h-11 w-full items-center rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50'

/** A sample of the list in the state key: the real one's look, in the flow of the key so that it takes its own room. */
export const SAMPLE_LIST_CLASS =
  'flex flex-col overflow-hidden rounded-md border border-white/30 bg-neutral-800'

/** A sample of a match; the highlighted one (`data-active`) has the bar and the surface of the real one. */
export const SAMPLE_OPTION_CLASS =
  'flex min-h-12 flex-col justify-center border-l-4 border-transparent px-3 py-1 data-active:border-white data-active:bg-white/15'

/** A sample of a state: its parts one over the other with a small gap. */
export const SAMPLE_STACK_CLASS = 'flex flex-col gap-1.5'
