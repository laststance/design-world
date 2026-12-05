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

/** A button of the specimen: 44 px tall, with the keyboard's ring. */
export const BUTTON_CLASS = `inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/50 hover:bg-white/10 active:bg-white/20 aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:border-white/15 aria-disabled:text-neutral-400 aria-disabled:hover:bg-white/5 aria-disabled:active:bg-white/5 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The grid of tiles: two columns or four, which the reader picks. */
export const GRID_CLASS = {
  '2': 'grid max-w-3xl grid-cols-2 gap-3',
  '4': 'grid max-w-3xl grid-cols-4 gap-2',
} as const

/** A tile: a square picture that opens the viewer, its caption laid over its foot. */
export const TILE_CLASS = `group relative block aspect-square w-full overflow-hidden rounded-lg border border-white/20 text-left hover:border-white active:brightness-[0.82] ${FOCUS_RING_CLASS} motion-safe:transition-[border-color,filter] motion-safe:duration-150`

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

/** The row of controls under the picture. */
export const CONTROLS_CLASS =
  'flex flex-wrap items-center justify-between gap-2'
