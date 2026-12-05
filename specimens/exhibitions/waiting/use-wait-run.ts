import { useCallback, useEffect, useRef, useState } from 'react'

/** How often a running wait reports how far along it is, in milliseconds: often enough for a bar, rarely enough to rest. */
const TICK_MS = 100

/** Where a wait is: not started, running, or over. */
export type WaitPhase = 'idle' | 'waiting' | 'done'

/** What one run of a wait has reached. */
interface WaitRun {
  readonly phase: WaitPhase
  /** How far along the wait is, from 0 to 1; it is 1 when the wait is done. */
  readonly progress: number
}

/** The wait before anything was started. */
const NOT_STARTED: WaitRun = { phase: 'idle', progress: 0 }

/**
 * Runs a made-up wait that lasts a given time and reports how far along it is, so that each way to wait in the
 * exhibition has the same clock to show: a ring that turns while it lasts, a bar that fills, placeholders that give
 * way. It is a timer, not a request: nothing leaves the page.
 *
 * Every card of "Five ways to wait" calls it with the wait length the reader chose.
 *
 * @param durationMs - How long a run lasts, in milliseconds.
 * @returns
 * - `phase` and `progress`: where the run is
 * - `start`: begins a new run, from the start, whether one is running or not
 *
 * @example
 * ```tsx
 * const { phase, progress, start } = useWaitRun(3000)
 * ```
 */
export function useWaitRun(durationMs: number): WaitRun & {
  readonly start: () => void
} {
  const [run, setRun] = useState<WaitRun>(NOT_STARTED)
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const stop = useCallback(() => {
    clearInterval(timer.current)
  }, [])
  // A run that is still going when the card leaves the page stops with it
  useEffect(() => stop, [stop])
  const start = useCallback(() => {
    stop()
    const startedAt = performance.now()
    setRun({ phase: 'waiting', progress: 0 })
    timer.current = setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / durationMs)
      setRun({ phase: progress < 1 ? 'waiting' : 'done', progress })
      // The last tick ends the run: nothing is left to count
      if (progress >= 1) {
        stop()
      }
    }, TICK_MS)
  }, [durationMs, stop])
  return { ...run, start }
}
