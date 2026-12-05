import { useCallback, useEffect, useRef, useState } from 'react'

/** Where the clock is: how much of the duration has passed, whether it is running, and whom it is running for. */
interface ClockState {
  /** The share of the duration that has passed, from 0 to 1. */
  readonly time: number
  readonly isPlaying: boolean
  /** The names the playback is for, or `null` while it is for everyone (a scrub, or a playback of all). */
  readonly active: readonly string[] | null
}

/** The clock before anything was played: at the start, for everyone. */
const AT_START: ClockState = { time: 0, isPlaying: false, active: null }

/**
 * Keeps the one clock a piece of "Easing, drawn" moves its dots by: the share of the duration that has passed, from 0
 * to 1. A playback runs it from 0 to 1 over the duration with one animation frame after another; a scrub sets it by
 * hand. The dots do not move by the browser's own easing: each takes its place from the curve's value at the clock's
 * time, so that the dot, the mark on the drawn curve and the dots of the trail are one thing.
 *
 * The pieces "Twelve curves" and "Compare two" call it; they never start a playback for a reader who asked for less
 * motion, and a scrub is theirs to use.
 *
 * @param durationMs - How long a playback lasts, in milliseconds.
 * @returns
 * - `time`, `isPlaying` and `active`: where the clock is
 * - `play`: runs the clock from the start for the names given, or for everyone with `null`
 * - `scrubTo`: stops any playback and sets the time, for everyone
 *
 * @example
 * ```tsx
 * const clock = useEasingClock(1200)
 * clock.play(['ease-out'])
 * ```
 */
export function useEasingClock(durationMs: number): ClockState & {
  readonly play: (names: readonly string[] | null) => void
  readonly scrubTo: (time: number) => void
} {
  const [state, setState] = useState<ClockState>(AT_START)
  const frame = useRef(0)
  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current)
  }, [])
  // A playback still going when the piece leaves the page stops with it
  useEffect(() => stop, [stop])
  const play = useCallback(
    (names: readonly string[] | null) => {
      stop()
      const startedAt = performance.now()
      setState({ time: 0, isPlaying: true, active: names })
      const tick = (now: number): void => {
        const time = Math.min(1, (now - startedAt) / durationMs)
        setState({ time, isPlaying: time < 1, active: names })
        // The next frame is asked for until the duration has passed
        if (time < 1) {
          frame.current = requestAnimationFrame(tick)
        }
      }
      frame.current = requestAnimationFrame(tick)
    },
    [durationMs, stop],
  )
  const scrubTo = useCallback(
    (time: number) => {
      stop()
      setState({ time, isPlaying: false, active: null })
    },
    [stop],
  )
  return { ...state, play, scrubTo }
}
