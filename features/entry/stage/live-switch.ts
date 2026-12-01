/**
 * What moves on the first screen at a switch of variant besides the stage's picture: the mark of the selected tab
 * slides to the tab pressed, the copy control takes the width of its new words, which fade in, and the Prompt rises
 * into place. They are the page's own elements moving, not pictures of them: while a browser shows the picture of an
 * element in a view transition, the element takes no press, and a copy pressed right after a switch would be lost.
 */

/** How long the tab's mark slides and the copy control's width changes. */
const SLIDE_DURATION_MS = 360

/** How long the copy control's new words take to show, and how long they wait. */
const WORDS = { duration: 200, delay: 80 }

/** How long the next Prompt takes to rise into place, and how long it waits. */
const PROMPT = { duration: 460, delay: 40 }

/** How far below its place the next Prompt starts. */
const PROMPT_RISE_PX = 28

/** The site's easing (`--ease-out` of theme.css), read by a script as the styles read it. */
const EASING_PROPERTY = '--ease-out'

/** The page's document, as far as a switch searches it. */
type SearchablePage = Pick<ParentNode, 'querySelector'>

/** The elements of the first screen that move, as a switch finds them. */
interface LiveParts {
  /** The variant on the stage. */
  readonly variantId: string | null
  /** The selected tab, whose `::before` is the mark. */
  readonly tab: Element
  readonly copyButton: Element
  /** The copy control's words for the variant on the stage. */
  readonly copyWords: Element | null
  readonly prompt: Element | null
  readonly tabBox: DOMRect
  readonly copyBox: DOMRect
}

/**
 * Finds the parts that move, for the variant on the stage, and measures them.
 *
 * @param page - The page's document.
 * @returns The parts, or `null` on a page without a switch.
 */
function findLiveParts(page: SearchablePage): LiveParts | null {
  const tab = page.querySelector(
    '[data-entry-stage] .stage-tab[aria-selected="true"]',
  )
  const copyButton = page.querySelector(
    '[data-entry-stage] .first-screen-prompt > .copy-control > .copy-button',
  )
  // An entry with one variant, or none, has nothing to switch
  if (tab === null || copyButton === null) {
    return null
  }
  const variantId = tab.getAttribute('data-variant-tab')
  const partOfVariant = `[data-variant-part="${variantId}"]`
  return {
    variantId,
    tab,
    copyButton,
    copyWords: copyButton.querySelector(partOfVariant),
    prompt: page.querySelector(
      `[data-entry-stage] .first-screen-prompt-text${partOfVariant}`,
    ),
    tabBox: tab.getBoundingClientRect(),
    copyBox: copyButton.getBoundingClientRect(),
  }
}

/**
 * Moves the live parts of the first screen from where they were before a switch to where they are after it.
 *
 * @param before - The parts before the switch.
 * @param after - The parts after it.
 */
function moveLiveParts(before: LiveParts, after: LiveParts): void {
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
  // The words never break into a second line while the control is still narrower than they are
  after.copyButton.animate(
    [
      { width: `${before.copyBox.width}px`, whiteSpace: 'nowrap' },
      { width: `${after.copyBox.width}px`, whiteSpace: 'nowrap' },
    ],
    { id: 'entry-stage-copy', duration: SLIDE_DURATION_MS, easing },
  )
  after.copyWords?.animate([{ opacity: 0 }, { opacity: 1 }], {
    ...WORDS,
    id: 'entry-stage-copy-words',
    easing: 'ease-out',
    fill: 'backwards',
  })
  after.prompt?.animate(
    [
      { opacity: 0, translate: `0 ${PROMPT_RISE_PX}px` },
      { opacity: 1, translate: '0 0' },
    ],
    { ...PROMPT, id: 'entry-stage-prompt', easing, fill: 'backwards' },
  )
}

/**
 * Runs a switch of variant and then moves the first screen's own elements from where they were to where they are now.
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
  const before = findLiveParts(page)
  update()
  const after = findLiveParts(page)
  // Only a switch from one variant to another moves anything
  if (before && after && before.variantId !== after.variantId) {
    moveLiveParts(before, after)
  }
}
