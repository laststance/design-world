/**
 * What moves on the first screen at a switch of variant besides the stage's picture: the mark of the selected tab
 * slides to the tab pressed. It is the page's own element moving, not a picture of it: while a browser shows the
 * picture of an element in a view transition, the element takes no press, and a tab pressed right after a switch
 * would be lost.
 */

/** How long the tab's mark slides: as long as the stage's strip (`--dur-switch` of theme.css), so that they arrive together. */
const SLIDE_DURATION_MS = 240

/** The site's easing (`--ease-out` of theme.css), read by a script as the styles read it. */
const EASING_PROPERTY = '--ease-out'

/** The page's document, as far as a switch searches it. */
type SearchablePage = Pick<ParentNode, 'querySelector'>

/** The element of the first screen that moves, as a switch finds it. */
interface LiveTab {
  /** The variant on the stage. */
  readonly variantId: string | null
  /** The selected tab, whose `::before` is the mark. */
  readonly tab: Element
  readonly tabBox: DOMRect
}

/**
 * Finds the part that moves, for the variant on the stage, and measures it.
 *
 * @param page - The page's document.
 * @returns The tab, or `null` on a page without a switch.
 */
function findLiveTab(page: SearchablePage): LiveTab | null {
  const tab = page.querySelector(
    '[data-entry-stage] .stage-tab[aria-selected="true"]',
  )
  // An entry with one variant, or none, has nothing to switch
  if (tab === null) {
    return null
  }
  return {
    variantId: tab.getAttribute('data-variant-tab'),
    tab,
    tabBox: tab.getBoundingClientRect(),
  }
}

/**
 * Moves the tab's mark from where it was before a switch to where it is after it.
 *
 * @param before - The tab before the switch.
 * @param after - The tab after it.
 */
function moveLiveTab(before: LiveTab, after: LiveTab): void {
  const easing = getComputedStyle(after.tab)
    .getPropertyValue(EASING_PROPERTY)
    .trim()
  const left = before.tabBox.left - after.tabBox.left
  const right = after.tabBox.right - before.tabBox.right
  after.tab.animate([{ inset: `0 ${right}px 0 ${left}px` }, { inset: '0' }], {
    id: 'entry-stage-tab',
    pseudoElement: '::before',
    duration: SLIDE_DURATION_MS,
    easing,
  })
}

/**
 * Runs a switch of variant and then moves the first screen's own tab mark from where it was to where it is now.
 * A switch that shows the same variant as before moves nothing.
 *
 * {@link switchVariant} calls it for a reader who welcomes motion, with the update that selects the variant.
 *
 * @param page - The page's document.
 * @param update - Selects the variant, synchronously.
 *
 * @example
 * ```ts
 * switchLiveParts(document, () => flushSync(() => select('drawer--push')))
 * ```
 */
export function switchLiveParts(
  page: SearchablePage,
  update: () => void,
): void {
  const before = findLiveTab(page)
  update()
  const after = findLiveTab(page)
  // Only a switch from one variant to another moves anything
  if (before && after && before.variantId !== after.variantId) {
    moveLiveTab(before, after)
  }
}
