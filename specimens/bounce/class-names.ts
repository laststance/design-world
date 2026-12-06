/**
 * The Tailwind classes of the bounce specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why). The drops themselves are the style text of
 * `bounce-model.ts`, which names the classes `bn-ball`, `bn-bounce`, `bn-elastic` and `bn-ease`.
 */

/** The line that names a stage's numbers, in Geist Mono. */
export const VALUE_CLASS =
  'font-mono text-[13px] leading-snug text-neutral-300 [overflow-wrap:anywhere]'

/**
 * The box a ball falls in: 168px high with a frame of its own. A ball held up stands 100px above the line, which keeps
 * its top 6px inside the frame.
 */
export const STAGE_CLASS =
  'relative h-42 overflow-hidden rounded-[10px] border border-white/20 bg-neutral-950'

/** The line the ball lands on: 2px high, its top at the ball's bottom edge (24px up). */
export const FLOOR_CLASS = 'absolute inset-x-3 bottom-[22px] h-0.5 bg-[#8a8a8a]'

/** A dashed line at the height a rebound reaches; its `bottom` is set from the model. */
export const MARK_CLASS =
  'absolute inset-x-3 h-0 border-t border-dashed border-[#4a4a4a]'

/** A ball: 36px across, standing on the line. Its colour is the one it is given. */
export const BALL_CLASS =
  'absolute bottom-6 left-[calc(50%-18px)] size-9 rounded-full'

/** The list of where a bounce belongs. */
export const USES_CLASS = 'grid gap-2 text-sm leading-snug text-neutral-300'
