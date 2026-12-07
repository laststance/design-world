/**
 * The Tailwind classes of the arc motion specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why). The moves themselves are the style text of
 * `arc-motion-model.ts`, which names the classes `am-straight`, `am-x`, `am-y` and `am-flat`.
 */

/** The lines that name a stage's curves, in Geist Mono; each line is one unit, so a curve is never broken inside. */
export const CURVE_LINES_CLASS =
  'grid gap-0.5 font-mono text-[13px] leading-snug text-neutral-300'

/** One line of those. */
export const CURVE_LINE_CLASS = 'block'

/** The box a card crosses. Its width is the unit `cqw` measures the length of the run in. */
export const STAGE_CLASS =
  'relative h-44 overflow-hidden rounded-[10px] border border-white/20 bg-neutral-950 [container-type:inline-size]'

/** The box of the one-axis stage, which is shorter. */
export const FLAT_STAGE_CLASS =
  'relative h-[72px] overflow-hidden rounded-[10px] border border-white/20 bg-neutral-950 [container-type:inline-size]'

/** The dashed square a card is going to. */
export const GOAL_CLASS =
  'absolute top-2.5 right-2.5 size-11 rounded-lg border-2 border-dashed border-neutral-500'

/** The goal of the one-axis stage. */
export const FLAT_GOAL_CLASS =
  'absolute top-[13px] right-2.5 size-11 rounded-lg border-2 border-dashed border-neutral-500'

/** A card, standing at the start in the stage's bottom left corner. */
export const CARD_CLASS =
  'absolute bottom-2.5 left-2.5 size-11 rounded-lg bg-[#7cb7ff]'

/** The card of the one-axis stage. */
export const FLAT_CARD_CLASS =
  'absolute bottom-[13px] left-2.5 size-11 rounded-lg bg-[#7cb7ff]'

/** The box that moves the arc's card sideways; the card inside it moves up. */
export const ARC_CARD_BOX_CLASS = 'absolute bottom-2.5 left-2.5 size-11'

/** The arc's card itself, which fills its box. */
export const ARC_CARD_CLASS = 'absolute inset-0 rounded-lg bg-[#7cb7ff]'

/** A dot: 8px across, its centre on the card's centre line (28px and 4px of radius make the card's 32px). */
export const DOT_CLASS =
  'absolute bottom-7 left-7 size-2 rounded-full bg-[#ffd479]'

/** A dot of the one-axis stage. */
export const FLAT_DOT_CLASS =
  'absolute bottom-[31px] left-7 size-2 rounded-full bg-[#ffd479]'
