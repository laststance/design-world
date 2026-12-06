import { useEffect, useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  CLOCK_ROW_CLASS,
  COLON_CLASS,
  COLON_DOT_CLASS,
  CONTROLS_CLASS,
  DISABLED_BUTTON_CLASS,
  LIVE_CLASS,
  MESSAGE_CLASS,
  PAGE_CLASS,
  PAIR_CLASS,
  PANEL_CLASS,
} from './class-names.ts'
import {
  clockReducer,
  digitsOf,
  initialClockState,
  spokenTime,
} from './clock-model.ts'
import { FOLD_KEYFRAMES } from './FlipCard.tsx'
import { FlipDigit } from './FlipDigit.tsx'
import { StateKey } from './StateKey.tsx'

/** How long a second is, in the milliseconds the timer's tick waits. */
const TICK_MS = 1000

/**
 * Flip clock, Timer: a three minute timer drawn as four cards whose top halves fold down over a hinge across the
 * middle. Start runs it, Pause stops it where it is, Reset goes back to three minutes, and "+1 minute" adds a minute.
 * Only a card whose digit changes folds, so on a running clock the seconds card folds every second and the others
 * wait. A reader who asked for reduced motion sees each new digit at once. A screen reader finds the time as words in
 * a timer that never announces itself, and a status line that says only what a press did: started, paused at a time,
 * reset, a minute added, time is up. The page starts at three minutes, never at the time of the day, so that it is the
 * same at every opening.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `flip-clock--timer`. The state a
 * specimen starts in makes no difference to the timer, so it takes no props.
 *
 * @returns The page with the clock, its controls and the key of the states.
 *
 * @example
 * ```tsx
 * <Timer />
 * ```
 */
export default function Timer(): ReactElement {
  const [clock, dispatch] = useReducer(
    clockReducer,
    undefined,
    initialClockState,
  )
  const isRunning = clock.status === 'running'
  const isFinished = clock.status === 'finished'
  const digits = digitsOf(clock.remaining)

  // A running timer takes a second off every second, and the timer stops when it is not running
  useEffect(() => {
    // A timer that is not running has no clock to keep
    if (!isRunning) {
      return undefined
    }
    const timer = setInterval(() => {
      dispatch({ type: 'tick' })
    }, TICK_MS)
    return (): void => {
      clearInterval(timer)
    }
  }, [isRunning])

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <style>{FOLD_KEYFRAMES}</style>
        <header className={LIVE_CLASS}>
          <h1 className="text-xl font-semibold text-neutral-50">
            Flip clock timer
          </h1>
          <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
            Each card folds its top half down over the hinge when its digit
            changes. Start the timer to watch the seconds fold.
          </p>
        </header>
        <section
          aria-label="Timer and its controls"
          className={`${LIVE_CLASS} ${PANEL_CLASS}`}
        >
          <div
            aria-label="Tea timer"
            className={CLOCK_ROW_CLASS}
            data-clock-status={clock.status}
            role="timer"
          >
            <span className="sr-only">{spokenTime(clock.remaining)}</span>
            <span className={PAIR_CLASS}>
              <FlipDigit digit={digits[0] ?? '0'} />
              <FlipDigit digit={digits[1] ?? '0'} />
            </span>
            <span aria-hidden="true" className={COLON_CLASS}>
              <span className={COLON_DOT_CLASS} />
              <span className={COLON_DOT_CLASS} />
            </span>
            <span className={PAIR_CLASS}>
              <FlipDigit digit={digits[2] ?? '0'} />
              <FlipDigit digit={digits[3] ?? '0'} />
            </span>
          </div>
          <div className={CONTROLS_CLASS}>
            <button
              aria-disabled={isFinished}
              className={`${QUIET_BUTTON_CLASS} ${DISABLED_BUTTON_CLASS}`}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: isRunning ? 'pause' : 'start' })
              }}
              type="button"
            >
              {isRunning ? 'Pause' : 'Start'}
            </button>
            <button
              className={QUIET_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'reset' })
              }}
              type="button"
            >
              Reset
            </button>
            <button
              className={QUIET_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'add-minute' })
              }}
              type="button"
            >
              +1 minute
            </button>
          </div>
          <p className={MESSAGE_CLASS} role="status">
            {clock.message}
          </p>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
