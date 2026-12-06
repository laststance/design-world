/**
 * The Tailwind classes of the radial menu specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import type { WheelArc } from './wheel-model.ts'

/** The ring the keyboard's focus draws on every control: a white outline that stands off its edge. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The page of the fake application: as wide as its window, so that the key of states under the wheel has room. */
export const PAGE_CLASS =
  'flex w-full flex-col gap-5 px-4 py-5 text-neutral-100 md:px-6'

/** The column the wheel, its arc row and its status stand in: 39rem (624 px), the width the wheel was drawn for. */
export const COLUMN_CLASS = 'flex w-full max-w-[39rem] flex-col gap-5'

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

/** The frame of a picture in the state key: the wheel's ground at a fixed size, so that every part stands at whole pixels. */
export const SAMPLE_FRAME_CLASS =
  'relative h-24 w-38 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-neutral-900'

/** The centre button at its own size, held at rest in the frame's middle. */
export const SAMPLE_CENTRE_CLASS =
  'absolute top-[15px] left-[43px] grid size-16 place-items-center rounded-full border border-white/30 bg-neutral-100 text-sm font-semibold text-neutral-950'

/** The point an arc's items spread from in a picture, a box with no size, as {@link ORIGIN_CLASS} is in the live wheel. */
export const SAMPLE_ORIGIN_CLASS: Readonly<Record<WheelArc, string>> = {
  full: 'absolute size-0 top-[47px] left-[75px]',
  half: 'absolute size-0 top-[78px] left-[75px]',
  quarter: 'absolute size-0 top-[76px] left-[28px]',
}

/** The centre button drawn small, on the origin of an arc's picture. */
export const SAMPLE_HUB_CLASS =
  'absolute -mt-3 -ml-3 size-6 rounded-full border border-white/30 bg-neutral-100'

/** One item drawn small: a pill with no words, centred on its place. */
export const SAMPLE_PIP_CLASS =
  'absolute -mt-1.5 -ml-3.5 h-3 w-7 rounded-full border border-white/40 bg-neutral-600'

/** What the pictures of the arcs scale the wheel's distances by: the live wheel's items are 80 px wide and 112 to 120 px out. */
export const SAMPLE_SCALE = 0.35

/** One item at its own size in a picture of a state, centred in the frame; the pinned look is one of {@link PINNED_ITEM_CLASS}. */
export const SAMPLE_ITEM_CLASS =
  'absolute top-[25px] left-[35px] grid h-11 w-20 place-items-center rounded-full border text-sm font-medium text-neutral-50'

/** The looks an item is held in for the key: the classes the live item's `hover:`, `focus-visible:` and `active:` give. */
export const PINNED_ITEM_CLASS = {
  hover: 'border-white/60 bg-neutral-700',
  focus:
    'border-white/30 bg-neutral-800 outline-2 outline-offset-2 outline-white',
  press: 'border-white/60 bg-neutral-900',
} as const

/** The status panel of a picture: the live one's own look, on a ground the frame sets it off from. */
export const SAMPLE_STATUS_CLASS =
  'absolute inset-x-3 top-3 rounded-lg border border-white/10 bg-neutral-950 px-3 py-2 text-sm text-neutral-200'
