import { useEffect } from 'react'
import type { Dispatch } from 'react'

import type { KeyframeAction } from './keyframe-model.ts'

/**
 * Runs the playhead while the animation plays: on each frame of the browser it tells the specimen's rules how many
 * milliseconds went by, until the animation stops, either because the reader paused it or because the rules stopped it at
 * the end. The box and the playhead are drawn from the playhead's time, so the animation the reader sees is the one the
 * keyframes describe, frame by frame.
 *
 * The specimen calls it on every render with whether the animation plays.
 *
 * @param isPlaying - Whether the playhead is running.
 * @param dispatch - The specimen's dispatch, which receives the `tick` action.
 *
 * @example
 * ```tsx
 * usePlayback(state.isPlaying, dispatch)
 * ```
 */
export function usePlayback(
  isPlaying: boolean,
  dispatch: Dispatch<KeyframeAction>,
): void {
  useEffect(() => {
    // A paused animation has no frames to ask for
    if (!isPlaying) {
      return undefined
    }
    let last = performance.now()
    let frame = 0
    const onFrame = (now: number): void => {
      dispatch({ type: 'tick', deltaMs: now - last })
      last = now
      frame = requestAnimationFrame(onFrame)
    }
    frame = requestAnimationFrame(onFrame)
    return (): void => {
      cancelAnimationFrame(frame)
    }
  }, [isPlaying, dispatch])
}
