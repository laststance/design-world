import type { SpecimenWindow } from '../../../lib/specimen-window.ts'

/**
 * The smallest scale the stage shows a window at: below it, a specimen's 12px text would be drawn under 10px, which no
 * one reads in place. A stage that would scale the window lower shows it unscaled instead, at the stage's own width.
 * DESIGN.md ("The stage") states the same number, and `entry-page.css` writes it as the width 870.4px (0.85 of 1024).
 */
export const MIN_FRAME_SCALE = 0.85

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
 * at most 1), only where the primary pointer is fine and the scale would not fall below {@link MIN_FRAME_SCALE}; otherwise unscaled,
 * the frame taking the stage's own width. The stage's CSS draws the same boxes before the island hydrates.
 *
 * The stage calls it when it renders and again each time its width changes.
 *
 * @param input - The stage's width, the variant's window, and whether the primary pointer is fine.
 * @returns The layout, with the scale when scaled.
 *
 * @example
 * ```ts
 * frameLayout({ stageWidthPx: 920, window: { widthPx: 1024, heightPx: 576 }, pointerIsFine: true })
 * // => { mode: 'scaled', scale: 0.8984375 }
 * frameLayout({ stageWidthPx: 640, window: { widthPx: 1024, heightPx: 576 }, pointerIsFine: true })
 * // => { mode: 'unscaled' }
 * ```
 */
export function frameLayout(input: {
  readonly stageWidthPx: number
  readonly window: SpecimenWindow
  readonly pointerIsFine: boolean
}): FrameLayout {
  const scale = input.stageWidthPx / input.window.widthPx
  // Without a fine primary pointer (a phone, a tablet), or where the window would shrink past the floor, nothing is scaled
  if (!input.pointerIsFine || scale < MIN_FRAME_SCALE) {
    return { mode: 'unscaled' }
  }
  return { mode: 'scaled', scale: Math.min(scale, MAX_FRAME_SCALE) }
}
