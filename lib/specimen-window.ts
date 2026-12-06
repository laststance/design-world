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

/**
 * How a still is taken: the size of the browser's window and, for a phone's stage, the touch screen of a phone.
 * These are the options of a Playwright browser context, spelled out here so that `lib/` imports no browser.
 */
export interface StillContext {
  /** The window's size, in CSS pixels. */
  readonly viewport: { readonly width: number; readonly height: number }
  /** A phone: the page lays out as a mobile browser does (a layout viewport as wide as the window, overlay scroll bars). */
  readonly isMobile?: true
  /** A touch screen: the pointer is coarse and cannot hover, so a control takes the 44px of a finger, never the mouse's 40px. */
  readonly hasTouch?: true
}

/**
 * Gives the browser context a variant's own still is taken in: a window of the variant's size, with a mouse. The stage
 * draws this still on a reader's laptop, scaled to its own width, where the pointer is fine.
 *
 * The still script calls it for the job of each variant's own window, and the test of the stills for the same.
 *
 * @param platform - What the variant runs on.
 * @returns The context's options.
 *
 * @example
 * ```ts
 * ownStillContextOf('web') // => { viewport: { width: 1024, height: 576 } }
 * ```
 */
export function ownStillContextOf(
  platform: VariantData['platform'],
): StillContext {
  const { widthPx, heightPx } = specimenWindowOf(platform)
  return { viewport: { width: widthPx, height: heightPx } }
}

/**
 * Gives the browser context a variant's narrow still is taken in: the window of {@link narrowWindowOf} on a phone, with
 * a touch screen. The stage shows this still only to a reader on a phone, whose pointer is coarse: the specimen that
 * replaces it lays out with the 44px targets of a finger (`any-pointer-coarse:`), and a still taken with a mouse's
 * 40px sizes put the content 8 to 24px elsewhere, so that the page moved when the specimen came in (the visual review
 * of #186, `pr186-vl-2`).
 *
 * The still script calls it for the job of each variant's narrow still, and the test of the stills for the same.
 *
 * @param platform - What the variant runs on.
 * @returns The context's options.
 *
 * @example
 * ```ts
 * narrowStillContextOf('mobile') // => { viewport: { width: 342, height: 844 }, isMobile: true, hasTouch: true }
 * ```
 */
export function narrowStillContextOf(
  platform: VariantData['platform'],
): StillContext {
  const { widthPx, heightPx } = narrowWindowOf(platform)
  return {
    viewport: { width: widthPx, height: heightPx },
    isMobile: true,
    hasTouch: true,
  }
}
