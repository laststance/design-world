import { SAVE_DURATION_MS } from './autosave-model.ts'

/**
 * The Tailwind classes of the autosave specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The note's box: a text area the size of a short note, with the ring of the site's controls on focus. */
export const NOTE_CLASS =
  'min-h-36 w-full resize-y rounded-lg border border-white/20 bg-neutral-950 p-3 text-base text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The label above the note's box. */
export const NOTE_LABEL_CLASS =
  'mb-1 block text-sm font-semibold text-neutral-50'

/** The bar under the box: the status line, then the connection switch and Retry. */
export const BAR_CLASS =
  'mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2'

/** The status line: a dot that is a shape and not a colour alone, then the words. It keeps room for its longest sentence. */
export const STATUS_CLASS =
  'flex min-h-11 flex-1 items-center gap-2 text-sm text-neutral-100'

/** The ease of every change of state: a quick start and a long settle, the site's own. */
const STATE_EASE = 'motion-safe:ease-[cubic-bezier(0.2,0,0,1)]'

/**
 * The dot's box: one 12 px square in which the four shapes are stacked, so that the shape a state leaves fades out while
 * the shape it enters fades in, and the line never changes size.
 */
export const DOT_CLASS = 'relative inline-block size-3 shrink-0'

/**
 * One shape of the stack. A shape that is not the state's is faint, small and blurred; the state's own is whole. Under
 * `no-preference` the change takes 300 ms (opacity, scale from a quarter, blur from 4 px) and can be turned round half
 * way, since a transition starts from the value it is at; under reduced motion it is one frame.
 */
export const DOT_LAYER_CLASS = `absolute inset-0 border-2 border-current opacity-0 scale-25 blur-[4px] data-[active=true]:opacity-100 data-[active=true]:scale-100 data-[active=true]:blur-none motion-safe:transition-[opacity,scale,filter] motion-safe:duration-300 ${STATE_EASE}`

/** The shape of each state, so that no state is told by its colour alone: a disc, a hollow square, a ring, a diamond. */
export const DOT_SHAPE_CLASS = {
  saved: 'rounded-full bg-current',
  unsaved: 'rounded-none',
  saving: 'rounded-full',
  failed: 'rotate-45 bg-current',
} satisfies Record<'saved' | 'unsaved' | 'saving' | 'failed', string>

/** A pinned dot of the state key: the same shape on its own, with no stack, no fade and no motion at all. */
export const SAMPLE_DOT_CLASS =
  'inline-block size-3 shrink-0 border-2 border-current'

/**
 * The one movement of the saving ring: it swells once while a save is in flight and settles back at the size it began
 * with, in the time the made-up save takes. It runs once and ends where it began, so nothing is cut when the save ends
 * (a looping pulse was cut at half strength) and no animation runs for ever. Only for a reader who allows motion.
 */
export const SAVING_STYLES = `@media (prefers-reduced-motion: no-preference) {
  @keyframes autosave-swell {
    50% {
      transform: scale(1.3);
    }
  }
  [data-shape='saving'][data-active='true'] {
    animation: autosave-swell ${String(SAVE_DURATION_MS)}ms ease-in-out;
  }
}`

/** The words of the status line: they arrive over the same 300 ms as the shape, so that dot and sentence change as one. */
export const WORDS_CLASS = `starting:opacity-0 motion-safe:transition-opacity motion-safe:duration-300 ${STATE_EASE}`

/** The place Retry takes: it arrives over the same 300 ms, inside the bar. */
export const RETRY_SLOT_CLASS = `inline-flex starting:opacity-0 motion-safe:transition-opacity motion-safe:duration-300 ${STATE_EASE}`

/** A button: 44 px tall, with the ring of the site's controls on focus, a shade when pressed and a give of 4 per cent. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,border-color,scale] motion-safe:duration-150 motion-safe:active:scale-[0.96]'

/** The panel of the facts under the bar: the version and the words the last save kept. */
export const FACTS_CLASS =
  'mt-3 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-neutral-900 p-3 text-sm'

/** The name of a fact. */
export const FACT_NAME_CLASS = 'text-neutral-300'

/** The value of a fact. */
export const FACT_VALUE_CLASS =
  'font-mono text-neutral-50 [overflow-wrap:anywhere]'

/**
 * The key's list in two columns from 768 px and one below it. The shared key stands three in a row from 1024 px, which
 * leaves the fourth of four states alone in its row (3 + 1); two and two keep each card as wide as its sample and its
 * words need.
 */
export const KEY_TWO_COLUMNS_CLASS = 'lg:[&_ul]:grid-cols-2'

/** The pinned samples of the state key: a small status line, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
