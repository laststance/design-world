/**
 * The boxes that stick under the top bar and list the page's own parts, saying where the reader is: Blume's column "On
 * this page" beside a documentation page (its aside, which also holds the page's actions), and the decision page's own
 * column beside its reading part and, below 64rem, the band of its row. Each sticks inside a container that ends before
 * the page does, above the site's footer.
 */
const STUCK_CONTENTS =
  '[data-blume-toc], .decision-contents, .decision-contents-row'

/**
 * The mark of a stuck box once it has been judged: "gone" while the end of its container has pushed it up from its place,
 * "whole" while it stands in its place. `theme.css` draws it. The name is the module's own, so that no other part of a
 * page that carries a mark of its state (an exhibition's piece, a part of the home page) is hidden by its rule.
 */
const STUCK_MARK = 'data-stuck-contents'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/** How far above its place a box may stand and still count as there: a scroll can leave a fraction of a pixel. */
const PLACE_TOLERANCE_PX = 1

/**
 * Says whether a stuck box stands above the place it sticks to: the box sticks inside a container, and where the page's
 * foot under that container is taller than the window below the box, the container's end comes up into the box's place
 * before the page ends and pushes it up behind the top bar. On a phone the decision page's band stood at 10..84px under a
 * bar of 0..64px, its pills faint through the glass and, in WebKit, deaf to a tap (#883); at 1280px the decision page's
 * column stood at -93px (#981), and Blume's column at -111px on About and -71px on For agents (#1011), their titles and
 * first links under the glass.
 *
 * {@link showStuckContentsWholeOrNone} calls it for each box it judges.
 *
 * @param boxTop - The box's top, in px from the top of the window.
 * @param stuckTop - The top the box sticks to: the foot of the top bar for Blume's column and the band, 24px under it for
 * the decision page's column.
 * @returns Whether the box stands higher than its place, by more than the fraction of a pixel a scroll can leave.
 *
 * @example
 * ```ts
 * isPushedUp(10, 64) // => true
 * isPushedUp(64, 64) // => false
 * isPushedUp(900, 88) // => false: the box still stands in the page's flow, below its place
 * ```
 */
export function isPushedUp(boxTop: number, stuckTop: number): boolean {
  return boxTop < stuckTop - PLACE_TOLERANCE_PX
}

/**
 * Marks each stuck box of the page's contents gone while the end of its container pushes it up from its place under the
 * top bar, and in its place again once it stands whole there: a box part behind the bar showed its links through the
 * bar's glass and took no press there. A box that is not drawn at the window's width keeps its mark.
 *
 * {@link installStuckContents} calls it once a frame while the page scrolls, when the window changes size and when the
 * router brings a page.
 *
 * @param browserWindow - The window whose page holds the boxes.
 *
 * @example
 * ```ts
 * showStuckContentsWholeOrNone(window) // Blume's column at -191px under a bar of 0..64px => data-stuck-contents="gone"
 * ```
 */
export function showStuckContentsWholeOrNone(browserWindow: Window): void {
  // Each stuck list the page holds, of which a width may leave some undrawn
  for (const box of browserWindow.document.querySelectorAll(STUCK_CONTENTS)) {
    // A box that is not drawn at this width stands nowhere
    if (box.getClientRects().length === 0) {
      continue
    }
    const isGone = isPushedUp(
      box.getBoundingClientRect().top,
      Number.parseFloat(browserWindow.getComputedStyle(box).top),
    )
    const mark = isGone ? 'gone' : 'whole'
    // Only a change is written, so that a frame that moves nothing writes nothing
    if (box.getAttribute(STUCK_MARK) !== mark) {
      box.setAttribute(STUCK_MARK, mark)
    }
  }
}

/**
 * Keeps every stuck list of the page's own parts whole under the top bar or gone whole, never part behind it
 * (`DESIGN.md`, "The frame"): each frame the page scrolls, each change of the window's size and each page the router
 * brings in, the boxes are judged once ({@link showStuckContentsWholeOrNone}). No observer of the page's sizes runs: a
 * decision page holds the stage, whose frame Firefox lays out unstyled before each turn of one (`DESIGN.md`, "No observer
 * of the page's sizes runs while the stage's frame loads its specimen page"), and no page with a stuck list grows or
 * shrinks near its end with no scroll.
 *
 * `SiteHeader.astro`'s script runs it once, on the first page: the listeners on the window and the document hear every
 * page the router brings in after it.
 *
 * @param browserWindow - The window whose pages hold the boxes.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installStuckContents(window)
 * ```
 */
export function installStuckContents(browserWindow: Window): () => void {
  const listeners = new AbortController()
  let isJudgeAsked = false
  const judgeInTheNextFrame = (): void => {
    // One judgment a frame, however many scroll events the frame brings
    if (isJudgeAsked) {
      return
    }
    isJudgeAsked = true
    browserWindow.requestAnimationFrame(() => {
      isJudgeAsked = false
      showStuckContentsWholeOrNone(browserWindow)
    })
  }
  // A scroll moves the boxes, and a change of size moves them and draws or hides them
  for (const type of ['scroll', 'resize']) {
    browserWindow.addEventListener(type, judgeInTheNextFrame, {
      passive: true,
      signal: listeners.signal,
    })
  }
  browserWindow.document.addEventListener(
    PAGE_LOAD_EVENT,
    () => {
      showStuckContentsWholeOrNone(browserWindow)
    },
    { signal: listeners.signal },
  )
  showStuckContentsWholeOrNone(browserWindow)
  return (): void => {
    listeners.abort()
  }
}
