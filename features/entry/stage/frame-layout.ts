import type { SpecimenWindow } from '../../../lib/specimen-window.ts'

/** The smallest scale the stage shows a window at: below it, controls would be too small to use. */
const MIN_FRAME_SCALE = 0.6

/** The largest scale: the stage never shows a window larger than it is. */
const MAX_FRAME_SCALE = 1

/** How the stage shows a variant's window. */
export type FrameLayout =
  | {
      /** The window at its own size, scaled down (by a CSS transform) to the stage's width. */
      readonly mode: 'scaled'
      readonly scale: number
    }
  | {
      /** The window laid out at the stage's own width, so that no control inside is ever shrunk. */
      readonly mode: 'unscaled'
    }

/**
 * Decides how the stage shows a variant's window: scaled to the stage's width (scale = stage width / window width,
 * at most 1), only where the primary pointer is fine and the scale would not fall below 0.6; otherwise unscaled,
 * the frame taking the stage's own width. The stage's CSS draws the same boxes before the island hydrates.
 *
 * The stage calls it when it renders and again each time its width changes.
 *
 * @param input - The stage's width, the variant's window, and whether the primary pointer is fine.
 * @returns The layout, with the scale when scaled.
 *
 * @example
 * ```ts
 * frameLayout({ stageWidthPx: 640, window: { widthPx: 1024, heightPx: 576 }, pointerIsFine: true })
 * // => { mode: 'scaled', scale: 0.625 }
 * frameLayout({ stageWidthPx: 358, window: { widthPx: 1024, heightPx: 576 }, pointerIsFine: true })
 * // => { mode: 'unscaled' }
 * ```
 */
export function frameLayout(input: {
  readonly stageWidthPx: number
  readonly window: SpecimenWindow
  readonly pointerIsFine: boolean
}): FrameLayout {
  const scale = input.stageWidthPx / input.window.widthPx
  // Without a fine primary pointer (a phone, a tablet), or where the window would shrink past 0.6, nothing is scaled
  if (!input.pointerIsFine || scale < MIN_FRAME_SCALE) {
    return { mode: 'unscaled' }
  }
  return { mode: 'scaled', scale: Math.min(scale, MAX_FRAME_SCALE) }
}
