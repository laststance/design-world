/**
 * The Tailwind classes of the autoplay specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The row of controls under the clip. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-3'

/** A button: 44 px tall, with the ring of the site's controls on focus. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 aria-pressed:border-sky-300 aria-pressed:bg-sky-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The clip: a 16 to 9 box that is a picture and nothing a reader can press. */
export const CLIP_CLASS =
  'relative grid aspect-video w-full max-w-xl place-items-center overflow-hidden rounded-lg border border-white/15 bg-gradient-to-br from-indigo-950 via-neutral-950 to-teal-950'

/** The turning square of the loop. */
export const SQUARE_CLASS =
  'size-20 rounded-xl border-2 border-sky-300 bg-sky-400/20 motion-safe:animate-spin motion-safe:[animation-duration:8s]'

/** The pulsing disc of the loop. */
export const DISC_CLASS =
  'absolute right-[18%] bottom-[22%] size-10 rounded-full bg-amber-300/70 motion-safe:animate-pulse motion-safe:[animation-duration:3s]'

/** The words on the poster frame: what the clip is and why it is not moving. */
export const POSTER_CLASS =
  'absolute inset-x-0 bottom-0 bg-neutral-950/80 px-3 py-2 text-sm text-neutral-100'

/** The bars of the sound meter, a picture that only shows while sound is on. */
export const METER_CLASS = 'flex h-6 items-end gap-1'

/** One bar of the meter. */
export const BAR_CLASS =
  'w-1.5 rounded-sm bg-emerald-300 motion-safe:animate-pulse'

/** The sentence under the controls that says what just happened and why. */
export const MESSAGE_CLASS = 'min-h-12 text-sm text-neutral-200'

/** The facts about the request, as a list of pairs. */
export const FACTS_CLASS =
  'grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-neutral-900 p-3 text-sm'

/** The name of a fact. */
export const FACT_NAME_CLASS = 'text-neutral-300'

/** The value of a fact. */
export const FACT_VALUE_CLASS =
  'font-mono text-neutral-50 [overflow-wrap:anywhere]'

/** The pinned samples of the state key: a small clip, a picture of the state. */
export const SAMPLE_CLASS = 'grid gap-1 text-xs text-neutral-200'

/** A small clip in a sample. */
export const SAMPLE_CLIP_CLASS =
  'grid h-14 place-items-center rounded border border-white/15 bg-gradient-to-br from-indigo-950 to-teal-950 font-mono text-neutral-100'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[0.6875rem] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
