import type { Page } from '@playwright/test'

/**
 * Waits until every animation of the page that ends has ended: the page's arrival (`site-arrive`, where each block
 * rises 28 px after its own delay and stands 28 px lower until it starts) and the fades that follow it.
 *
 * It exists because a test that aims the pointer at a control by its place on the screen reads the place the control
 * has before its block has risen: a fast browser aims at the lower place, and the block then rises from under the
 * pointer. An animation that repeats for ever, and one that follows the scroll, never end, so they are not waited for.
 *
 * Called by the tests that press a control by coordinates (`feedback.spec.ts`, and the press read's entry stages in
 * `specimen-press-states.ts`), and by the tests that read where the parts of a page stand once it has arrived
 * (`page-foot.spec.ts`).
 *
 * @param page - The page that has just loaded.
 * @returns Once every animation that ends has ended.
 *
 * @example
 * ```ts
 * await page.goto('/atlas/components/drawer')
 * await waitForArrivalToEnd(page)
 * ```
 */
export async function waitForArrivalToEnd(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ending = document.getAnimations().filter(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a transition on an
        // element that is not shown
        animation.effect.target?.checkVisibility() === true &&
        Number.isFinite(animation.effect.getComputedTiming().iterations) &&
        !(animation.timeline && 'source' in animation.timeline),
    )
    // An animation that the page cancels meanwhile rejects: it is over all the same
    await Promise.allSettled(
      ending.map(async (animation) => animation.finished),
    )
  })
}
