/**
 * The Tailwind classes of the autoplay specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The row of controls under the clip. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-3'

/**
 * What every button of the specimen shares: 44 px tall, with the ring of the site's controls on focus, a shade when
 * pressed and a give of 4 per cent. A control that carries `aria-pressed` also tints while it is on, beside the shape of
 * its icon. The padding is each button's own ({@link BUTTON_CLASS}, {@link ICON_BUTTON_CLASS}).
 */
const BUTTON_BASE_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 aria-pressed:border-sky-300 aria-pressed:bg-sky-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,border-color,scale] motion-safe:duration-150 motion-safe:active:scale-[0.96]'

/** A button of words alone (Pause and Play): the same room on both sides. */
export const BUTTON_CLASS = `${BUTTON_BASE_CLASS} px-4`

/**
 * A button whose icon stands before its words (Sound): the icon's side has 2px less room than the words' side, as the
 * site's own controls do (`DESIGN.md`, "Specimens: feedback, motion and states", an icon beside words).
 */
export const ICON_BUTTON_CLASS = `${BUTTON_BASE_CLASS} pr-4 pl-3.5`

/** The clip: a 16 to 9 box that is a picture and nothing a reader can press. */
export const CLIP_CLASS =
  'relative grid aspect-video w-full max-w-xl place-items-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-indigo-950 via-neutral-950 to-teal-950'

/** The turning square of the loop. */
export const SQUARE_CLASS =
  'size-20 rounded-xl border-2 border-sky-300 bg-sky-400/20 motion-safe:animate-spin motion-safe:[animation-duration:8s]'

/** The pulsing disc of the loop. */
export const DISC_CLASS =
  'absolute right-[18%] bottom-[22%] size-10 rounded-full bg-amber-300/70 motion-safe:animate-pulse motion-safe:[animation-duration:3s]'

/** The words on the poster frame: what the clip is and why it is not moving. */
export const POSTER_CLASS =
  'absolute inset-x-0 bottom-0 bg-neutral-950/80 px-3 py-2 text-sm text-neutral-100'

/**
 * The room of the sound meter: five bars of 6 px with four gaps of 4 px, 46 px wide and 24 px high. The room is kept
 * whether the bars are drawn or not, so that sound going on or off moves nothing in the row of controls.
 */
export const METER_CLASS = 'flex h-6 w-[46px] shrink-0 items-end gap-1'

/** The bars of the meter share this: as high as the meter, and scaled from their foot. */
export const BAR_CLASS = 'h-6 w-1.5 origin-bottom rounded-sm bg-emerald-300'

/**
 * What each bar does and where it rests. At rest (and for a reader who asked for less motion) the bars stand at 25, 75, 50,
 * 100 and 62.5 per cent of the meter, as a level meter that is read once. Under `no-preference` each bar moves between
 * a fifth of its height and the whole of it with a duration and a delay of its own, so that the five are never in phase.
 */
export const BAR_LEVEL_CLASSES: readonly string[] = [
  'scale-y-25 motion-safe:animate-[autoplay-level_0.55s_ease-in-out_-0.1s_infinite_alternate]',
  'scale-y-75 motion-safe:animate-[autoplay-level_0.8s_ease-in-out_-0.45s_infinite_alternate]',
  'scale-y-50 motion-safe:animate-[autoplay-level_0.65s_ease-in-out_-0.3s_infinite_alternate]',
  'scale-y-100 motion-safe:animate-[autoplay-level_0.95s_ease-in-out_-0.7s_infinite_alternate]',
  'scale-y-[0.625] motion-safe:animate-[autoplay-level_0.7s_ease-in-out_-0.2s_infinite_alternate]',
]

/**
 * The keyframe of a bar's level, written into the page once. Only a class behind `motion-safe:` names it. It moves the
 * `scale` property, which the bars' rest classes also set, so the animation takes the place of the rest height while it
 * runs and the bar returns to it when it stops.
 */
export const LEVEL_KEYFRAMES = `@keyframes autoplay-level {
  from {
    scale: 1 0.2;
  }
  to {
    scale: 1 1;
  }
}`

/**
 * The key's list in two columns from 768 px and one below it. The shared key stands three in a row from 1024 px, which
 * leaves the fourth of four states alone in its row (3 + 1); two and two keep each card as wide as its sample and its
 * words need.
 */
export const KEY_TWO_COLUMNS_CLASS = 'lg:[&_ul]:grid-cols-2'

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

/**
 * The clip in a sample: the live clip's box (16 to 9, the same gradient and edge, clipped) at the width of the key's cell,
 * at most 24rem. It is a container, so that its square and its disc keep the share of its width they have in the live
 * clip (80px and 40px in 576px: 14 and 7 per cent).
 */
export const SAMPLE_CLIP_CLASS =
  '@container relative grid aspect-video w-full max-w-sm place-items-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-indigo-950 via-neutral-950 to-teal-950'

/** The square of a sample clip: the live square at the same share of the clip's width, rested. */
export const SAMPLE_SQUARE_CLASS =
  'size-[14cqw] rounded-[18%] border-2 border-sky-300 bg-sky-400/20'

/** The square of the playing sample: a turn in, which a picture can show where the live clip moves. */
export const SAMPLE_SQUARE_TURNED_CLASS = `${SAMPLE_SQUARE_CLASS} rotate-[24deg]`

/** The disc of a sample clip: the live disc at the same share of the clip's width, in the same place. */
export const SAMPLE_DISC_CLASS =
  'absolute right-[18%] bottom-[22%] size-[7cqw] rounded-full bg-amber-300/70'

/** The poster words of a sample clip: the live poster's look, over the foot of the picture. */
export const SAMPLE_POSTER_CLASS =
  'absolute inset-x-0 bottom-0 bg-neutral-950/80 px-2 py-1 text-xs text-neutral-100'

/** The control of a sample: the live Pause and Play button (44 px tall, words alone) less the pointer's and the keyboard's looks. */
export const SAMPLE_CONTROL_CLASS =
  'inline-flex h-11 min-w-11 w-fit items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50'

/** The line under a sample: what tells the state apart. */
export const SAMPLE_CODE_CLASS =
  'font-mono text-[13px] whitespace-pre-line text-neutral-300 [overflow-wrap:anywhere]'
