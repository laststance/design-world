import { useLayoutEffect, useRef } from 'react'
import type { Dispatch, RefObject } from 'react'

import { clearBox, startMove } from './additive-dom.ts'
import type { AdditiveAction, AdditiveState } from './additive-model.ts'

/** The two boxes the hook moves, for the specimen to put in its lanes. */
interface MovingBoxes {
  /** The box of the lane that uses `composite: 'replace'`. */
  readonly replaceRef: RefObject<HTMLSpanElement | null>
  /** The box of the lane that uses `composite: 'add'`. */
  readonly addRef: RefObject<HTMLSpanElement | null>
}

/**
 * Starts each new press's move on both boxes, and clears the boxes when the specimen is reset. When the newest move of a
 * lane has ended it tells the specimen's rules, so that the next press begins a new series. A press made while a move is
 * running starts its own animation beside the older ones: what the lane does with them is the lane's `composite`.
 *
 * The specimen calls it on every render with its state.
 *
 * @param state - The specimen's state: its newest press and its reset count tell the hook what to do.
 * @param dispatch - The specimen's dispatch, which receives the `settled` action.
 * @returns The refs of the two boxes, which the specimen puts on its boxes.
 *
 * @example
 * ```tsx
 * const { replaceRef, addRef } = useMoves(state, dispatch)
 * ```
 */
export function useMoves(
  state: AdditiveState,
  dispatch: Dispatch<AdditiveAction>,
): MovingBoxes {
  const replaceRef = useRef<HTMLSpanElement>(null)
  const addRef = useRef<HTMLSpanElement>(null)
  const appliedPressId = useRef(0)
  const appliedResetId = useRef(0)
  const running = useRef<Animation[]>([])
  const newest = state.presses.at(-1)

  useLayoutEffect(() => {
    const replaceBox = replaceRef.current
    const addBox = addRef.current
    // Without both boxes there is nothing to move
    if (replaceBox === null || addBox === null) {
      return
    }
    // A reset clears both boxes, and a press that came before it is forgotten
    if (appliedResetId.current !== state.resetId) {
      appliedResetId.current = state.resetId
      appliedPressId.current = state.pressCount
      clearBox(replaceBox, running.current)
      clearBox(addBox, running.current)
      running.current = []
      return
    }
    // Only a press that has not been put on the boxes yet starts a move
    if (newest === undefined || newest.id === appliedPressId.current) {
      return
    }
    appliedPressId.current = newest.id
    const started = [
      startMove(replaceBox, state.modes.replace, newest),
      startMove(addBox, state.modes.add, newest),
    ].filter((animation) => animation !== null)
    running.current = [...running.current, ...started]
    // When the newest move has ended in both lanes the series is over; a cancelled move ends too
    void Promise.allSettled(
      started.map(async (animation) => animation.finished),
    ).then(() => {
      running.current = running.current.filter(
        (animation) => !started.includes(animation),
      )
      dispatch({ type: 'settled', pressId: newest.id })
    })
  }, [dispatch, newest, state.modes, state.pressCount, state.resetId])

  return { replaceRef, addRef }
}
