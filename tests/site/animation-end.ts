import type { Page } from '@playwright/test'

/**
 * Takes each animation of the page that ends in time to its end, and names the ones that do not end in time.
 *
 * An animation ends in time when its own timing says so (its delay and its turns come to `endMs` or less), and not when a
 * machine has got to draw its last frame: a loaded phone stalled for seconds and read an arrival of 750 ms as one that was
 * not over, which a wait on the clock could not tell from a page whose animation is too long. One that ends in time is
 * taken to its end, which is where the page rests.
 *
 * Only what is drawn is judged (on an iPhone, WebKit never settles `finished` of a transition on an element that is not
 * shown), and neither is an animation that no clock ends: one that a scroll or a view timeline drives (a specimen's
 * highlight that follows the scroll finishes when the reader scrolls to the end) or that repeats for ever (the pulse of a
 * loading state, which the page shows at every moment of its cycle).
 *
 * Called by the specs that read a specimen where its fades and moves rest (`found-cookie.spec.ts`, `found-landing.spec.ts`,
 * `menu-bar-extra.spec.ts`); `animation-end.spec.ts` holds what it must find.
 *
 * @param page - The page, loaded.
 * @param endMs - The longest an animation may take to end, in milliseconds, delay included.
 * @returns One line for each animation that is paused or takes longer than `endMs`, with its element and its timing; none
 *   when every animation that is drawn ends in time.
 *
 * @example
 * ```ts
 * await unfinishedAnimationsOf(page, 2_000) // => [] on a page whose blocks rise in over 750 ms
 * await unfinishedAnimationsOf(page, 2_000) // => ['running on <div class="slow">, 3000 ms for 1 turns after 0 ms']
 * ```
 */
export async function unfinishedAnimationsOf(
  page: Page,
  endMs: number,
): Promise<string[]> {
  return page.evaluate((limitMs) => {
    /** Whether the animation is a keyframe effect on an element that is shown. */
    const isOnAShownElement = (animation: Animation): boolean => {
      const effect = animation.effect
      return (
        effect instanceof KeyframeEffect &&
        effect.target?.checkVisibility() === true
      )
    }
    /** Whether the animation stops after a number of turns, and no scroll or view timeline drives it. */
    const endsOnTheClock = (animation: Animation): boolean => {
      const turns = animation.effect?.getComputedTiming().iterations
      return (
        Number.isFinite(turns) &&
        !(animation.timeline && 'source' in animation.timeline)
      )
    }
    const drawn = document
      .getAnimations()
      .filter(
        (animation) =>
          isOnAShownElement(animation) && endsOnTheClock(animation),
      )
    const isTooLong = (animation: Animation): boolean =>
      animation.playState === 'paused' ||
      Number(animation.effect?.getComputedTiming().endTime) > limitMs
    // Each animation that is running and ends in time goes to its end (a cancelled one is `idle`: a bar that takes a new
    // step every 300 ms replaces the transition of the last step, and the replaced one is not an animation that never ends)
    for (const animation of drawn) {
      // Only a running animation has an end to go to
      if (animation.playState === 'running' && !isTooLong(animation)) {
        animation.finish()
      }
    }
    return (
      drawn
        // A paused animation never ends, and a running one that takes longer than the time asked for is named
        .filter(
          (animation) =>
            (animation.playState === 'running' ||
              animation.playState === 'paused') &&
            isTooLong(animation),
        )
        .map((animation) => {
          const timing = animation.effect?.getComputedTiming()
          const target =
            animation.effect instanceof KeyframeEffect
              ? animation.effect.target
              : null
          return `${animation.playState} on <${target?.localName ?? '?'} class="${target?.className ?? ''}">, ${String(timing?.duration)} ms for ${String(timing?.iterations)} turns after ${String(timing?.delay)} ms`
        })
    )
  }, endMs)
}
