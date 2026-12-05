import type { CounterStatus } from './counter-model.ts'

/**
 * The Tailwind classes of the character counter specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why). The text controls, labels and
 * buttons it shares with the other form specimens are in `../shared/form-class-names.ts`.
 */

/** The textarea: the shared text control, taller, and free to grow downwards but not sideways. */
export const TEXTAREA_CLASS = 'min-h-28 resize-y py-2 leading-relaxed'

/** The row under the textarea that holds the counter at its right edge. */
export const COUNTER_ROW_CLASS = 'flex items-start justify-end gap-3'

/**
 * The counter's words in each status. Colour follows the status, and so do the words themselves ("18 left", "limit
 * reached", "12 over"), so that colour is never the only sign. A counter inside a disabled field dims with it.
 */
export const COUNT_CLASS: Record<CounterStatus, string> = {
  empty: 'text-xs tabular-nums text-neutral-300',
  under: 'text-xs tabular-nums text-neutral-300',
  near: 'text-xs tabular-nums font-medium text-amber-300',
  at: 'text-xs tabular-nums font-semibold text-amber-200',
  over: 'text-xs tabular-nums font-semibold text-rose-300',
}

/** The line that says what a paste added. */
export const PASTE_NOTE_CLASS = 'text-xs text-neutral-300'

/** A pinned textarea of the state key: the same look as the real one, a div that holds no focus. */
export const SAMPLE_TEXT_CLASS =
  'min-h-14 w-full whitespace-pre-wrap break-words rounded-lg border px-3 py-2 text-sm leading-relaxed'

/** The edge of a pinned textarea in each status: rose when the note is over, a thin white line otherwise. */
export const SAMPLE_EDGE_CLASS: Record<CounterStatus, string> = {
  empty: 'border-white/25 bg-neutral-950 text-neutral-400',
  under: 'border-white/25 bg-neutral-950 text-neutral-50',
  near: 'border-white/25 bg-neutral-950 text-neutral-50',
  at: 'border-white/25 bg-neutral-950 text-neutral-50',
  over: 'border-rose-400 bg-neutral-950 text-neutral-50',
}

/** The edge of a pinned textarea that is disabled: dim, with the cursor that says it is not allowed. */
export const SAMPLE_DISABLED_CLASS =
  'border-white/25 bg-neutral-950 text-neutral-50 opacity-60 cursor-not-allowed'
