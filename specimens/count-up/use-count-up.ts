import { useCallback, useEffect, useRef, useState } from 'react'

import { prefersReducedMotion } from '../shared/reduced-motion-query.ts'

import { progressAt } from './count-up-model.ts'

/** Where the count stands: waiting to be seen, running, or finished on the totals. */
export type CountPhase = 'waiting' | 'counting' | 'done'

/** What the hook gives the statistics: how far the count is, where it stands, and the two ways to start it. */
interface CountUp {
  /** The share of the count that is done, from 0 to 1; every figure of the page shows its own total at that share. */
  readonly progress: number
  /** Where the count stands. */
  readonly phase: CountPhase
  /** Starts the count again from zero, whatever it was doing. */
  readonly replay: () => void
  /** A ref for the element whose first appearance on the screen starts the count, once. */
  readonly watch: (element: Element | null) => (() => void) | undefined
}

/** How much of the watched element must be on the screen before the count starts. */
const VISIBLE_SHARE = 0.4

/**
 * Runs the count of the statistics: one clock for the whole group, so that every figure lands together. The count
 * starts the first time the watched element is on the screen, and never again from scrolling: only {@link CountUp.replay}
 * starts it again. A reader who asked for reduced motion gets the totals at once, with no count.
 *
 * The statistics specimen calls it once.
 *
 * @returns The progress, the phase, `replay` and `watch`.
 *
 * @example
 * ```tsx
 * const count = useCountUp()
 * return <ul ref={count.watch}>…</ul>
 * ```
 */
export function useCountUp(): CountUp {
  const [state, setState] = useState<Pick<CountUp, 'progress' | 'phase'>>(() =>
    // A reader who wants no motion never sees a number on its way
    prefersReducedMotion()
      ? { progress: 1, phase: 'done' }
      : { progress: 0, phase: 'waiting' },
  )
  const frame = useRef(0)
  const hasStarted = useRef(false)

  const replay = useCallback((): void => {
    cancelAnimationFrame(frame.current)
    hasStarted.current = true
    // Reduced motion shows the totals at once, and so does a replay
    if (prefersReducedMotion()) {
      setState({ progress: 1, phase: 'done' })
      return
    }
    const startedAt = performance.now()
    setState({ progress: 0, phase: 'counting' })
    const step = (now: number): void => {
      const progress = progressAt(now - startedAt)
      setState({ progress, phase: progress >= 1 ? 'done' : 'counting' })
      // The next frame is asked for only while the count has ground to cover
      if (progress < 1) {
        frame.current = requestAnimationFrame(step)
      }
    }
    frame.current = requestAnimationFrame(step)
  }, [])

  const watch = useCallback(
    (element: Element | null): (() => void) | undefined => {
      // A ref that is let go of has nothing to watch
      if (element === null) {
        return undefined
      }
      // A page whose browser has no observer counts at once instead of never
      if (typeof IntersectionObserver === 'undefined') {
        replay()
        return undefined
      }
      const observer = new IntersectionObserver(
        (entries) => {
          // The first sight of the group starts the count; scrolling away and back changes nothing
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect()
            // A count already started by a press is not started again by a scroll
            if (!hasStarted.current) {
              replay()
            }
          }
        },
        { threshold: VISIBLE_SHARE },
      )
      observer.observe(element)
      return (): void => {
        observer.disconnect()
      }
    },
    [replay],
  )

  // A page that goes away stops the clock
  useEffect(
    () => (): void => {
      cancelAnimationFrame(frame.current)
    },
    [],
  )

  return { ...state, replay, watch }
}
