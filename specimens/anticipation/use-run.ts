import { useCallback, useEffect, useRef } from 'react'
import type { Dispatch, RefObject } from 'react'

import {
  MOVE_DURATION_MS,
  PLAIN_KEYFRAMES,
  WITH_WIND_UP_KEYFRAMES,
} from './anticipation-model.ts'
import type { WindUpAction } from './anticipation-model.ts'

/** What {@link useRun} gives the specimen. */
interface Run {
  /** The ref of the icon with a wind-up, for the specimen to put on its element. */
  readonly withWindUpRef: RefObject<HTMLSpanElement | null>
  /** The ref of the icon with no wind-up. */
  readonly plainRef: RefObject<HTMLSpanElement | null>
  /** Starts the move on both icons from the start, in place of the move that runs, if one does. */
  readonly play: () => void
  /** Cancels the move that runs, if one does: the icons are left to the place their class gives them. */
  readonly stop: () => void
}

/**
 * Runs the specimen's move on its two icons by the Web Animations API, one animation for each icon, and keeps at most one
 * run alive: a new run, a stop and the specimen leaving the page all cancel the run before, so that a press is never
 * doubled on a press. A run that ends by itself tells the specimen once; a run that was cancelled tells it nothing.
 *
 * The specimen's component calls it once, and calls `play` for Go and `stop` for At rest.
 *
 * @param dispatch - The specimen's dispatch, which receives `arrived` when a run ends by itself.
 * @returns The two icons' refs and the two ways to start and to stop a run.
 *
 * @example
 * ```tsx
 * const { withWindUpRef, plainRef, play, stop } = useRun(dispatch)
 * ```
 */
export function useRun(dispatch: Dispatch<WindUpAction>): Run {
  const withWindUpRef = useRef<HTMLSpanElement>(null)
  const plainRef = useRef<HTMLSpanElement>(null)
  const running = useRef<Animation[]>([])
  // A run is known by its number: a callback of a run that was replaced finds the number moved on and does nothing
  const runNumber = useRef(0)

  const stop = useCallback((): void => {
    runNumber.current += 1
    // The cancelled animations stop drawing at once, so that the icons are where their class puts them
    for (const animation of running.current) {
      animation.cancel()
    }
    running.current = []
  }, [])

  const play = useCallback((): void => {
    const withWindUpIcon = withWindUpRef.current
    const plainIcon = plainRef.current
    // Without both icons there is nothing to move
    if (withWindUpIcon === null || plainIcon === null) {
      return
    }
    // The run that is going is replaced: it is cancelled, never left to run beside the new one
    stop()
    const options: KeyframeAnimationOptions = {
      duration: MOVE_DURATION_MS,
    }
    const started = [
      withWindUpIcon.animate([...WITH_WIND_UP_KEYFRAMES], options),
      plainIcon.animate([...PLAIN_KEYFRAMES], options),
    ]
    running.current = started
    const thisRun = runNumber.current
    // A finished promise is rejected when its animation is cancelled, which `allSettled` takes as an end of its own
    void Promise.allSettled(
      started.map(async (animation) => animation.finished),
    ).then(() => {
      // A run that was replaced or stopped before it ended is no end to tell
      if (runNumber.current !== thisRun) {
        return
      }
      running.current = []
      dispatch({ type: 'arrived' })
    })
  }, [dispatch, stop])

  useEffect(() => {
    return (): void => {
      // The page going away cancels the run, and stops the callback of the run from touching a specimen that is gone
      stop()
    }
  }, [stop])

  return { withWindUpRef, plainRef, play, stop }
}
