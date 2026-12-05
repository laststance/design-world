import { useLayoutEffect } from 'react'
import type { Dispatch, RefObject } from 'react'
import { flushSync } from 'react-dom'

import type { ColumnPlan, OdometerAction } from './odometer-model.ts'
import { startRolls } from './roll-dom.ts'

/**
 * Rolls the reels when the value changes. Before the browser paints the plan of a change it starts the animation of each
 * column that moves; when they have all ended it cancels them, which hands each strip back to the style the page draws,
 * and tells the odometer's rules that the roll is over, in the same turn, so that the page at rest is drawn before the
 * browser paints again. A change that comes in the middle of a roll cancels it, and the end of the older roll is ignored.
 *
 * The specimen calls it on every render with the plan of the number.
 *
 * @param containerRef - The element that holds the reels.
 * @param columns - The plan of the number, which holds the digits each reel passes while a roll is on.
 * @param isRolling - Whether a roll is on its way.
 * @param rollId - Which change the roll is for.
 * @param dispatch - The odometer's dispatch, which receives the `settled` action.
 *
 * @example
 * ```tsx
 * useRoll(reelsRef, planColumns(state.previous, state.value, state.isRolling), state.isRolling, state.rollId, dispatch)
 * ```
 */
export function useRoll(
  containerRef: RefObject<HTMLElement | null>,
  columns: readonly ColumnPlan[],
  isRolling: boolean,
  rollId: number,
  dispatch: Dispatch<OdometerAction>,
): void {
  useLayoutEffect(() => {
    const container = containerRef.current
    // Nothing rolls at rest, and a page without the reels has nothing to roll
    if (!isRolling || container === null) {
      return undefined
    }
    const animations = startRolls(container, columns)
    let isReplaced = false
    void Promise.allSettled(
      animations.map(async (animation) => animation.finished),
    ).then(() => {
      // A roll that a newer change replaced, or that the page left, settles nothing
      if (isReplaced) {
        return
      }
      // The strips go back to the style the page draws, and the page at rest is drawn in the same turn
      for (const animation of animations) {
        animation.cancel()
      }
      flushSync(() => {
        dispatch({ type: 'settled', rollId })
      })
    })
    return (): void => {
      isReplaced = true
      // A reel that is still rolling stops where it is
      for (const animation of animations) {
        animation.cancel()
      }
    }
  }, [containerRef, columns, isRolling, rollId, dispatch])
}
