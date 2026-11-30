import type { VariantData } from './schemas.ts'

/** The size of the window a specimen runs in, in CSS pixels. */
export interface SpecimenWindow {
  readonly widthPx: number
  readonly heightPx: number
}

/** The window of a web or desktop variant: a 16:9 window of a laptop's size. */
const WIDE_WINDOW: SpecimenWindow = { widthPx: 1024, heightPx: 576 }

/** The window of a mobile variant: a phone held upright. */
const PHONE_WINDOW: SpecimenWindow = { widthPx: 390, heightPx: 844 }

/**
 * Gives the window a variant runs in: 1024 by 576 for a web, desktop or terminal variant, 390 by 844 for a mobile
 * one. The stage scales this window to its own width, and the still is taken at this size.
 *
 * The entry page's view calls it for each variant it puts on the stage; the still script calls it for the size of
 * each still.
 *
 * @param platform - What the variant runs on.
 * @returns The window's width and height.
 *
 * @example
 * ```ts
 * specimenWindowOf('web') // => { widthPx: 1024, heightPx: 576 }
 * specimenWindowOf('mobile') // => { widthPx: 390, heightPx: 844 }
 * ```
 */
export function specimenWindowOf(
  platform: VariantData['platform'],
): SpecimenWindow {
  // Only a phone is upright; a terminal runs in a desktop window
  return platform === 'mobile' ? PHONE_WINDOW : WIDE_WINDOW
}
