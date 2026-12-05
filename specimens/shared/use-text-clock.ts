import { useEffect } from 'react'
import type { Dispatch } from 'react'

/**
 * The two actions every text effect that moves by itself takes from its clock: the system's motion setting changed, and
 * the next step is due. The effect's own reducer takes more actions than these; its `dispatch` is still a
 * `Dispatch<ClockAction<…>>`, because a function that takes more kinds of action takes these.
 */
type ClockAction<Tick extends string> =
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }
  | { readonly type: Tick }

/** What {@link useTextClock} needs. */
interface TextClockOptions<Tick extends string> {
  /** The dispatch of the effect's reducer. */
  readonly dispatch: Dispatch<ClockAction<Tick>>
  /** Whether the person asked their system for less motion ({@link useReducedMotion} says). */
  readonly isReducedMotion: boolean
  /** The `type` of the action that moves the effect one step on. */
  readonly tickType: Tick
  /** How long until the next step, in milliseconds, counted from the moment the state was drawn; `null` when none is due. */
  readonly delayMs: number | null
  /** What a new draw of the state changes, so that a press starts the count again. */
  readonly restartKey: unknown
}

/**
 * Runs the clock of a text effect that moves by itself (Rotating words, Text scramble, Typewriter): tells the effect's
 * reducer when the system's motion setting changes, and dispatches its tick action once `delayMs` has passed since the
 * state was last drawn.
 *
 * Each of those specimens calls it once, so the three share one timer rule: a step is due one delay after the last
 * draw, any hold, pause or press that changes the state starts the count again, and a state with no delay has no step
 * coming.
 *
 * @param options - The reducer's dispatch, the motion setting, the tick action, the delay and the restart key.
 * @returns Nothing; the hook sets up its effects.
 *
 * @example
 * ```tsx
 * useTextClock({ dispatch, isReducedMotion, tickType: 'tick', delayMs: isOn ? 45 : null, restartKey: state.step })
 * ```
 */
export function useTextClock<Tick extends string>({
  dispatch,
  isReducedMotion,
  tickType,
  delayMs,
  restartKey,
}: TextClockOptions<Tick>): void {
  // A system that starts asking for less motion while the page is open stops the effect
  useEffect(() => {
    dispatch({ type: 'reduced-motion', isOn: isReducedMotion })
  }, [dispatch, isReducedMotion])

  // The next step is due one delay after the last draw; a new draw starts the count again
  useEffect(() => {
    // With no delay there is no step coming
    if (delayMs === null) {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: tickType })
    }, delayMs)
    return (): void => {
      clearTimeout(timer)
    }
  }, [delayMs, dispatch, restartKey, tickType])
}
