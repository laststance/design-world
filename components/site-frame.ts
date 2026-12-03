/**
 * The frame a page of the site's own stands in under the top bar: beside the page tree, as every content page
 * stands, or the whole width of the window, for a page with a layout of its own (a decision).
 */
export type SiteFrame = 'beside-the-page-tree' | 'whole-width'

/** How a frame is laid out: the page mode Blume's layout is given, and who writes the page's first heading. */
interface FrameLayout {
  /**
   * Blume's page mode: `wide` keeps the page tree and gives the body the column's width; `center` has no page tree
   * and keeps the path above the page, the page's end and the site's footer.
   */
  readonly pageMode: 'wide' | 'center'
  /** Whether the layout writes the page's title and description as its first blocks; else the page writes its own. */
  readonly isHeadingTheLayouts: boolean
}

/** The layout of each frame. */
const FRAME_LAYOUTS: Readonly<Record<SiteFrame, FrameLayout>> = {
  'beside-the-page-tree': { pageMode: 'wide', isHeadingTheLayouts: true },
  'whole-width': { pageMode: 'center', isHeadingTheLayouts: false },
}

/**
 * Gives the layout of a frame, for the shell of the site's own pages.
 *
 * `SiteLayout.astro` calls it while a page renders.
 *
 * @param frame - The frame the page asked for.
 * @returns The page mode for Blume's layout, and whether the layout writes the page's heading.
 *
 * @example
 * ```ts
 * frameLayoutOf('whole-width') // => { pageMode: 'center', isHeadingTheLayouts: false }
 * ```
 */
export function frameLayoutOf(frame: SiteFrame): FrameLayout {
  return FRAME_LAYOUTS[frame]
}
