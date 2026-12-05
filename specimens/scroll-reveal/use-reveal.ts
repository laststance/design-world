import { useEffect, useLayoutEffect, useReducer } from 'react'
import type { Dispatch, RefObject } from 'react'

import { blockElementsOf, blockTopsOf, crossingsOf } from './reveal-dom.ts'
import {
  TRIGGER_ROOT_MARGIN,
  blocksBelowLine,
  initialRevealState,
  revealReducer,
  triggerLineOf,
} from './reveal-model.ts'
import type { RevealAction, RevealState } from './reveal-model.ts'

/**
 * Connects the reveal's rules to the page: once the page has mounted it hides the blocks below the fold (so that a page
 * whose script never runs shows everything), then an IntersectionObserver on the scroll container tells the rules which
 * blocks cross the trigger line. Replay scrolls the container to the top and starts the observer again, so that the
 * blocks in view fade up once more. With less motion asked for, none of it runs and every block stays shown.
 *
 * The specimen calls it once, with the scroll container it draws.
 *
 * @param scrollerRef - The scroll container.
 * @param order - The ids of the blocks in page order.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 * @returns The reveal's state and its dispatch.
 *
 * @example
 * ```tsx
 * const [state, dispatch] = useReveal(scrollerRef, ['route', 'pack'], false)
 * ```
 */
export function useReveal(
  scrollerRef: RefObject<HTMLElement | null>,
  order: readonly string[],
  isMotionReduced: boolean,
): [RevealState, Dispatch<RevealAction>] {
  const [state, dispatch] = useReducer(revealReducer, undefined, () =>
    initialRevealState(order, isMotionReduced),
  )

  // Before the first paint of a page that has the script: the blocks below the fold wait, so that none flashes
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    // With less motion nothing is hidden, and with no container there is nothing to arm
    if (scroller === null || isMotionReduced) {
      return
    }
    const line = triggerLineOf(scroller.getBoundingClientRect())
    dispatch({
      type: 'arm',
      waitingIds: blocksBelowLine(blockTopsOf(scroller), line),
    })
  }, [scrollerRef, isMotionReduced])

  // A change of the person's motion setting reaches the rules while the page is open
  useEffect(() => {
    dispatch({ type: 'motion', isReduced: isMotionReduced })
  }, [isMotionReduced])

  // Replay goes back to the top of the page
  useEffect(() => {
    const scroller = scrollerRef.current
    // The first render is no replay
    if (scroller !== null && state.replayCount > 0) {
      scroller.scrollTop = 0
    }
  }, [scrollerRef, state.replayCount])

  // The observer reports each block that crosses the trigger line; each replay starts a new one, which reports again
  useEffect(() => {
    const scroller = scrollerRef.current
    // With less motion, or no container, there is nothing to watch
    if (scroller === null || isMotionReduced) {
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const { entering, leaving } = crossingsOf(entries)
        // Only a batch that holds blocks of a kind is sent for that kind
        if (entering.length > 0) {
          dispatch({ type: 'enter', ids: entering })
        }
        // The same for the blocks that went out
        if (leaving.length > 0) {
          dispatch({ type: 'leave', ids: leaving })
        }
      },
      { root: scroller, rootMargin: TRIGGER_ROOT_MARGIN, threshold: 0 },
    )
    // Each block is watched from the moment the page has mounted
    for (const element of blockElementsOf(scroller)) {
      observer.observe(element)
    }
    return (): void => {
      observer.disconnect()
    }
  }, [scrollerRef, isMotionReduced, state.replayCount])

  return [state, dispatch]
}
