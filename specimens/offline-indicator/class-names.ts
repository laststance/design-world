/**
 * The Tailwind classes of the reconnect overlay specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The bar above the dashboard: the title and the two controls of the simulation, outside the overlay. */
export const BAR_CLASS = 'flex flex-wrap items-center justify-between gap-3'

/** The row of the bar's controls. */
export const BAR_CONTROLS_CLASS = 'flex flex-wrap items-center gap-2'

/** The dashboard's box: positioned, so that the overlay covers exactly it. */
export const DASHBOARD_CLASS = 'relative isolate overflow-hidden rounded-2xl'

/** The dashboard's own face: three counters and a list. */
export const DASHBOARD_FACE_CLASS =
  'flex flex-col gap-4 border border-white/10 bg-neutral-900 p-4 md:p-6'

/** The three counters: side by side from 640 px, one over another below it. */
export const COUNTERS_CLASS = 'grid gap-3 sm:grid-cols-3'

/** One counter. */
export const COUNTER_CLASS =
  'flex flex-col gap-1 rounded-xl border border-white/10 bg-neutral-950 px-4 py-3'

/** The number of a counter, in the page's tabular figures. */
export const COUNTER_NUMBER_CLASS =
  'text-3xl font-semibold text-neutral-50 [font-variant-numeric:tabular-nums]'

/** One row of the dashboard's list. */
export const LIST_ROW_CLASS =
  'flex items-center justify-between gap-3 border-b border-white/10 py-2 text-sm text-neutral-200 last:border-b-0'

/**
 * The overlay: it covers the dashboard, dims it with a dark tint, blurs it past reading by 8 px where the browser can
 * (a more solid tint where it cannot), and holds one state block in the middle.
 */
export const OVERLAY_CLASS =
  'absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-neutral-950/90 p-4 text-center supports-[backdrop-filter]:bg-neutral-950/65 supports-[backdrop-filter]:backdrop-blur-sm'

/** The state block: the icon, the word and the hint, one over another. */
export const STATE_BLOCK_CLASS = 'flex flex-col items-center gap-2'

/** The word of the state: large and bright while disconnected. */
export const WORD_CLASS = 'text-xl font-semibold text-neutral-50'

/** The word while a try is on its way: a step dimmer. */
export const WORD_TRYING_CLASS = 'text-xl font-semibold text-neutral-300'

/** The hint under the word: one constant line that says how to recover. */
export const HINT_CLASS = 'max-w-sm text-sm text-neutral-300 text-pretty'

/** The sample of the state key: a small picture of the overlay on the key's own ground. */
export const SAMPLE_CLASS =
  'flex w-full flex-col items-center gap-1 rounded-md border border-white/10 bg-neutral-950/90 p-3 text-center text-xs text-neutral-300'
