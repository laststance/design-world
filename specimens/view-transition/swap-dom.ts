import type { SwapPath } from './view-transition-model.ts'

/**
 * Tells whether a document can run a view transition.
 *
 * The specimen asks it before each change, so that a browser without `document.startViewTransition` still changes view,
 * with a plain swap.
 *
 * @param doc - The document the specimen runs in.
 * @returns Whether it has `startViewTransition`.
 *
 * @example
 * ```ts
 * hasViewTransitions(document) // => true in a browser that animates view changes
 * ```
 */
export function hasViewTransitions(doc: Document): boolean {
  return 'startViewTransition' in doc
}

/**
 * Makes a change of view by the chosen path. The view transition path hands the change to the browser, which takes a
 * picture of the old view, runs the update, takes a picture of the new one and animates between them; any other path runs
 * the update at once. Either way the update has run by the time the returned promise settles.
 *
 * The specimen calls it from the press of a card or of Back, with an update that renders the new view in the same turn.
 *
 * @param doc - The document the specimen runs in.
 * @param path - The path {@link choosePath} chose.
 * @param update - What changes the page: it has to leave the new view in the document when it returns.
 * @param direction - Which way the view goes, `open` for the detail view and `back` for the list. A view transition
 * has it on the root element as `data-vt-direction` while it runs, so that the style sheet gives Back a shorter move
 * than opening.
 * @returns A promise that settles when the transition has ended, or at once for a plain swap. It never rejects: a
 * transition that is skipped, for instance in a hidden tab, also ends.
 *
 * @example
 * ```ts
 * await swapView(document, 'view-transition', () => { flushSync(() => dispatch(action)) }, 'open')
 * ```
 */
export async function swapView(
  doc: Document,
  path: SwapPath,
  update: () => void,
  direction: 'open' | 'back',
): Promise<void> {
  // A plain swap is the change with nothing around it
  if (path !== 'view-transition') {
    update()
    return
  }
  doc.documentElement.dataset.vtDirection = direction
  const transition = doc.startViewTransition(update)
  // A skipped or failed transition has still ended, and the page is in its new state
  await transition.finished.catch(() => undefined)
  delete doc.documentElement.dataset.vtDirection
}
