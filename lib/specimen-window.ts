import type { VariantData } from './schemas.ts'

/** The size of the window a specimen runs in, in CSS pixels. */
export interface SpecimenWindow {
  readonly widthPx: number
  readonly heightPx: number
}

/** The window of a web or desktop variant: a 16:9 window of a laptop's size. */
const WIDE_WINDOW: SpecimenWindow = { widthPx: 1024, heightPx: 576 }

/** The width of the stage on a 390px screen: what a phone gives every window, since it scales none. */
const PHONE_STAGE_WIDTH_PX = 342

/** The window a phone's stage gives a wide variant: the stage's own width on a 390px screen, the window's height. */
const NARROW_WINDOW: SpecimenWindow = {
  widthPx: PHONE_STAGE_WIDTH_PX,
  heightPx: 576,
}

/** The window a phone's stage gives a mobile variant: the stage's own width, the height of a phone held upright. */
const NARROW_PHONE_WINDOW: SpecimenWindow = {
  widthPx: PHONE_STAGE_WIDTH_PX,
  heightPx: 844,
}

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

/**
 * Gives the window a variant's narrow still is taken at: what the stage shows of a variant on a phone, where it lays the
 * specimen out at the stage's own width instead of scaling the window down. A mobile variant has one too: its window is
 * 390 wide, the stage on a 390px screen is 342, and a still taken at 390 would be drawn smaller than the specimen that
 * replaces it, which then grows and moves.
 *
 * The still script calls it for the size of each narrow still, and the test of the stills for each variant's.
 *
 * @param platform - What the variant runs on.
 * @returns The window's width and height.
 *
 * @example
 * ```ts
 * narrowWindowOf('web') // => { widthPx: 342, heightPx: 576 }
 * narrowWindowOf('mobile') // => { widthPx: 342, heightPx: 844 }
 * ```
 */
export function narrowWindowOf(
  platform: VariantData['platform'],
): SpecimenWindow {
  return platform === 'mobile' ? NARROW_PHONE_WINDOW : NARROW_WINDOW
}
