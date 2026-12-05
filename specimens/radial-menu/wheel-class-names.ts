/**
 * The Tailwind classes of the radial menu specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import type { WheelArc } from './wheel-model.ts'

/** The ring the keyboard's focus draws on every control: a white outline that stands off its edge. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The page of the fake application. */
export const PAGE_CLASS =
  'flex w-full max-w-2xl flex-col gap-5 px-4 py-5 text-neutral-100 md:px-6'

/** The stage the wheel opens on: its size follows the arc, so that every item stays inside it. */
export const STAGE_CLASS: Readonly<Record<WheelArc, string>> = {
  full: 'relative mx-auto h-[19rem] w-full max-w-[22rem]',
  half: 'relative mx-auto h-[12.5rem] w-full max-w-[22rem]',
  quarter: 'relative h-[12.5rem] w-full max-w-[13.5rem]',
}

/** The point the wheel spreads from, a box with no size: the stage's middle, the foot's middle or the foot's corner. */
export const ORIGIN_CLASS: Readonly<Record<WheelArc, string>> = {
  full: 'absolute size-0 top-1/2 left-1/2',
  half: 'absolute size-0 bottom-10 left-1/2',
  quarter: 'absolute size-0 bottom-10 left-10',
}

/** The centre button: a round control 64 px across that opens and closes the wheel. */
export const CENTRE_BUTTON_CLASS = `absolute -top-8 -left-8 z-10 grid size-16 place-items-center rounded-full border border-white/30 bg-neutral-100 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The menu that holds the items: a box with no size at the centre button's middle, so that each item is placed from it. */
export const MENU_CLASS = 'absolute size-0'

/** One item of the wheel: a pill with its label, 80 by 44 px, centred on its place. */
export const ITEM_CLASS = `absolute -mt-[22px] -ml-10 grid h-11 w-20 place-items-center rounded-full border border-white/30 bg-neutral-800 text-sm font-medium text-neutral-50 hover:border-white/60 hover:bg-neutral-700 active:bg-neutral-900 motion-safe:transition-[translate,opacity,border-color,background-color] motion-safe:duration-200 motion-safe:ease-out ${FOCUS_RING_CLASS}`

/** The box the stage stands in: a dim ground that shows where the wheel may open. */
export const GROUND_CLASS =
  'rounded-xl border border-white/10 bg-neutral-900 p-3'

/** The status panel: the wheel's state and what was chosen last. */
export const STATUS_CLASS =
  'rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 text-sm text-neutral-200'
