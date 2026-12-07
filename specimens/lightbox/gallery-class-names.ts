/**
 * The Tailwind classes of the gallery overlay specimen of the lightbox entry. Only that specimen loads this file, so a
 * build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import type { PictureTone } from './gallery-model.ts'

/** The ring the keyboard's focus draws on every control: a white outline that stands off its edge. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The look of each drawn picture: gradients only, written whole so that Tailwind finds each class. */
export const TONE_CLASS: Readonly<Record<PictureTone, string>> = {
  ember: 'bg-[linear-gradient(135deg,#f5a524_0_40%,#3b2a0c_40%)]',
  tide: 'bg-[repeating-radial-gradient(circle_at_20%_110%,#24425f_0_14px,#17283a_14px_28px)]',
  moss: 'bg-[linear-gradient(#2d6a4f_0_33%,#40916c_33%_66%,#74c69d_66%)]',
  dusk: 'bg-[radial-gradient(circle_at_50%_45%,#fde68a_0_9%,transparent_10%),linear-gradient(#2e1a3d,#161420)]',
  frost:
    'bg-[repeating-linear-gradient(45deg,#1d3350_0_10px,#26446b_10px_20px)]',
  dune: 'bg-[repeating-radial-gradient(circle_at_80%_0,#f5a524_0_8px,#b5651d_8px_18px,#3a1d0a_18px_28px)]',
  reed: 'bg-[repeating-linear-gradient(90deg,#14261e_0_8px,#2d6a4f_8px_14px)]',
  glow: 'bg-[radial-gradient(circle_at_70%_30%,#f5a524,#14293d_65%)]',
}

/** What every button of the specimen shares: 44 px tall, a quiet face, a dashed one when it is off, and the keyboard's ring. */
const BUTTON_BASE_CLASS = `inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/25 bg-white/5 text-sm font-medium text-neutral-50 hover:border-white/50 hover:bg-white/10 active:border-white/50 active:bg-black/30 aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:border-white/15 aria-disabled:text-neutral-400 aria-disabled:hover:bg-white/5 ${FOCUS_RING_CLASS}`

/** A button of the specimen that shows words (Close, Previous, Next): 44 px tall, with the keyboard's ring. */
export const BUTTON_CLASS = `${BUTTON_BASE_CLASS} px-4`

/** A button of the specimen that shows an icon (Zoom out, Zoom in): 44 px square, named for a screen reader. */
export const ICON_BUTTON_CLASS = `${BUTTON_BASE_CLASS} w-11`

/** The grid of tiles: two columns or four, which the reader picks. */
export const GRID_CLASS = {
  '2': 'grid max-w-3xl grid-cols-2 gap-3',
  '4': 'grid max-w-3xl grid-cols-4 gap-2',
} as const

/** A tile: a square picture that opens the viewer, its caption laid over its foot. */
export const TILE_CLASS = `group relative block aspect-square w-full overflow-hidden rounded-lg border border-white/20 text-left hover:border-white active:brightness-[.82] motion-safe:transition-[border-color,filter] motion-safe:duration-150 ${FOCUS_RING_CLASS}`

/** The caption laid over the picture's foot: a dark band, so the words stay readable on any drawing. */
export const CAPTION_CLASS =
  'absolute inset-x-0 bottom-0 truncate bg-black/80 px-2 py-1 text-xs font-medium text-neutral-50 group-hover:bg-black motion-safe:transition-colors motion-safe:duration-150'

/** The scrim behind the viewer. */
export const SCRIM_CLASS =
  'fixed inset-0 bg-black/80 motion-safe:transition-opacity motion-safe:duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0'

/** The viewer: layered above the page, the page's own width at most. */
export const VIEWER_CLASS =
  'fixed top-1/2 left-1/2 flex max-h-[calc(100dvh-1rem)] w-[min(40rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border border-white/20 bg-neutral-900 p-3 text-neutral-100 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none motion-safe:transition-[opacity,scale] motion-safe:duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0'

/** The frame the viewer draws the picture in: it scrolls once the picture is larger than the frame. */
export const FRAME_CLASS = `min-h-0 flex-1 overflow-auto rounded-lg border border-white/15 bg-neutral-950 ${FOCUS_RING_CLASS}`

/** The picture itself in the viewer; its width is set to the zoom. */
export const VIEWER_PICTURE_CLASS = 'aspect-[4/3] max-w-none'

/** The row of controls under the picture: one row in every window, Previous and Next at its two ends. */
export const CONTROLS_CLASS = 'flex items-center justify-between gap-2'

/** The frame of a picture in the state key: the page's ground at a fixed size, so that every part stands at whole pixels. */
export const SAMPLE_FRAME_CLASS =
  'relative h-24 w-38 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-neutral-900'

/** Where each of the four small tiles of the closed picture stands, from the left, written whole for Tailwind. */
export const SAMPLE_TILE_LEFT_CLASS = [
  'left-[7px]',
  'left-[43px]',
  'left-[79px]',
  'left-[115px]',
] as const

/** One small tile of the closed picture: a drawn square with its caption band at the foot. */
export const SAMPLE_SMALL_TILE_CLASS =
  'absolute top-[33px] size-7 overflow-hidden rounded-sm border border-white/20'

/** The dark band at a small tile's foot, where its caption stands. */
export const SAMPLE_BAND_CLASS = 'absolute inset-x-0 bottom-0 h-1.5 bg-black/80'

/** The scrim of the open pictures. */
export const SAMPLE_SCRIM_CLASS = 'absolute inset-0 bg-black/80'

/** The viewer of the open pictures: a panel above the scrim. */
export const SAMPLE_VIEWER_CLASS =
  'absolute inset-x-5 inset-y-3 rounded-[11px] border border-white/30 bg-neutral-900'

/** The picture's frame inside the viewer of a picture; it clips what is larger than itself. */
export const SAMPLE_PICTURE_FRAME_CLASS =
  'absolute inset-x-1.5 top-1.5 h-9 overflow-hidden rounded-sm border border-white/15 bg-neutral-950'

/** The row of three small controls at the viewer's foot. */
export const SAMPLE_CONTROLS_CLASS =
  'absolute inset-x-1.5 bottom-1.5 flex items-center justify-between'

/** One small control of that row: a pill with no words. */
export const SAMPLE_PIP_CLASS =
  'h-3 w-7 rounded-full border border-white/25 bg-white/10'

/** The bar of a scroll box in the zoomed picture: it says that the picture scrolls. */
export const SAMPLE_SCROLL_BAR_CLASS =
  'absolute top-1 right-0.5 h-3 w-1 rounded-full bg-white/60'

/** A control that is off, at its own size, in a picture: dashed and dim, as `aria-disabled` draws the live one. */
export const SAMPLE_OFF_BUTTON_CLASS =
  'absolute top-[14px] grid h-11 place-items-center rounded-md border border-dashed border-white/15 bg-white/5 text-sm font-medium text-neutral-400'

/** The counter under an off control. */
export const SAMPLE_COUNTER_CLASS =
  'absolute inset-x-0 bottom-3 text-center text-sm text-neutral-300'

/** A tile at its own size in a picture of a look; the look is one of {@link PINNED_TILE_CLASS}. */
export const SAMPLE_BIG_TILE_CLASS =
  'absolute top-[15px] left-[43px] size-16 overflow-hidden rounded-lg border'

/** The looks a tile is held in for the key: what the live tile's `hover:` and `focus-visible:` give. */
export const PINNED_TILE_CLASS = {
  hover: 'border-white',
  focus: 'border-white/20 outline-2 outline-offset-2 outline-white',
} as const

/** The caption of a tile in a picture of a look. */
export const SAMPLE_CAPTION_CLASS =
  'absolute inset-x-0 bottom-0 truncate bg-black px-2 py-1 text-xs font-medium text-neutral-50'

/** The icon button at its own size, held pressed: what the live one's `active:` gives. */
export const SAMPLE_PRESSED_BUTTON_CLASS =
  'absolute top-[25px] left-[53px] grid size-11 place-items-center rounded-md border border-white/50 bg-black/30 text-neutral-50'
