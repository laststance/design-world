/**
 * Keeps an element at least as tall as it is now, for a press that is about to make it shorter.
 *
 * A press that folds a panel, sets a checklist aside or clears a run makes the page shorter. Where the page stands at
 * its end, the scroller then pulls its content down, and where the shorter part stands above the pressed control, the
 * control rises: either way the page moves under the pointer that pressed (`DESIGN.md`, "A press holds in every state
 * of its specimen", #657). The element keeps the room as empty space at its foot until {@link releaseHeight} lets it go,
 * when the next state draws its own height. The chunking test's Reset, the onboarding checklist's Dismiss, the
 * inspector's section folds and the sortable table's pager call it from their click handlers.
 *
 * @param element - The element whose height stays; nothing happens when there is none.
 *
 * @example
 * ```ts
 * holdHeight(pageRef.current)
 * ```
 */
export function holdHeight(element: HTMLElement | null | undefined): void {
  // An element not on the page has no height to keep
  if (element === null || element === undefined) {
    return
  }
  const held = Math.max(
    element.getBoundingClientRect().height,
    Number.parseFloat(element.style.minHeight) || 0,
  )
  element.style.minHeight = `${String(held)}px`
}

/**
 * Lets an element that {@link holdHeight} held take the height of what it holds again.
 *
 * The specimen that held the room calls it once the state that made the page shorter is over (the checklist shown
 * again, the next trial begun).
 *
 * @param element - The element whose room goes; nothing happens when there is none.
 *
 * @example
 * ```ts
 * releaseHeight(pageRef.current)
 * ```
 */
export function releaseHeight(element: HTMLElement | null | undefined): void {
  element?.style.removeProperty('min-height')
}
