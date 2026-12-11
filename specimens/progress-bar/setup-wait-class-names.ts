/**
 * The Tailwind classes of the setup wait specimen (Setup wait with a tip). Only that specimen loads this file, so a
 * build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

import type { WaitPhase } from './setup-wait-model.ts'

/**
 * The waiting page: one centred column in a dark panel, with room for the words and the bar, and for Try again under
 * them once the wait fails, so that Fail moves nothing below the panel: the panel that grew by the button pushed the
 * controls 41 to 57px down (#657). The room is the failed column's at its tallest: 322px, and 368px where a narrow
 * window gives the tip a third line.
 */
export const WAIT_PAGE_CLASS =
  'mx-auto flex min-h-[20.125rem] max-[23rem]:min-h-[23rem] w-full flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-neutral-900/40 px-4 py-8 text-center'

/** The sentence above the bar. */
export const WAIT_LEAD_CLASS = 'text-base text-neutral-100'

/** The bar's track: 4 px high and 240 px wide, shrinking to the column in a narrow window. */
export const TRACK_CLASS =
  'h-1 w-60 max-w-full overflow-hidden rounded-full bg-slate-600/60'

/**
 * The fill: as wide as the track and scaled from its left end, so that a step of the bar moves a layer and no layout.
 * The scale eases over 250 ms of the clock's 300 ms step where motion is welcome, so that a transition has ended before
 * the next step starts one (a step that cut the one before it short would leave a transition cancelled).
 */
export const FILL_CLASS =
  'block h-full w-full origin-left rounded-full motion-safe:transition-transform motion-safe:duration-250 motion-safe:ease-linear'

/** The colour of the fill in each phase: blue while it creeps, green when done, red when it failed. */
export const FILL_TONE: Readonly<Record<WaitPhase, string>> = {
  creeping: 'bg-sky-300',
  done: 'bg-emerald-400',
  failed: 'bg-rose-400',
}

/** The tip under the bar: a sentence to read while the job runs. */
export const TIP_CLASS = 'max-w-sm text-sm text-neutral-300 text-pretty'

/** The tip's link: a row of its own, 40 px high with a mouse and 44 px on a touch screen. */
export const TIP_LINK_CLASS =
  'inline-flex min-h-10 any-pointer-coarse:min-h-11 min-w-48 items-center justify-center rounded-lg px-4 text-sm font-medium text-sky-300 underline decoration-sky-300/60 underline-offset-4 hover:text-sky-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,filter] motion-safe:duration-150'

/** The line that says what the tip's link would do in a real page. */
export const LINK_NOTE_CLASS = 'min-h-5 text-sm text-neutral-300'

/** The sample of the state key that holds a bar: a track, its fill and the share in words. */
export const SAMPLE_BAR_CLASS = 'grid gap-2 py-2'
