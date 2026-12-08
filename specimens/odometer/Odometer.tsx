import { useMemo, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { DISPLAY_CLASS, DISPLAY_LABEL_CLASS } from './class-names.ts'
import {
  PHASE_NAMES,
  formatValue,
  initialOdometerState,
  odometerReducer,
  phaseOf,
  planColumns,
  randomValueOf,
} from './odometer-model.ts'
import { OdometerControls, StatusPanel } from './OdometerControls.tsx'
import { Reels } from './Reels.tsx'
import { StateKey } from './StateKey.tsx'
import { useRoll } from './use-roll.ts'

/** The value the odometer starts at. */
const START_VALUE = 1248

/** What the number counts: made up, and named so that the screen reader's text says what the figure is. */
const COUNT_LABEL = 'Parcels shipped this week'

/**
 * Odometer: a number whose digits are separate reels. When the value changes, each digit that changes rolls up (the value
 * rose) or down (it fell) to the new digit, the ones first; a digit comes in when the number grows a place and leaves
 * when it shrinks. Buttons add one, add ten, subtract one, draw a random value and reset to zero, and a number field sets
 * the value by typing or by the arrow keys. The value is also text for a screen reader, which hears it once, and the reels
 * are hidden from it. With less motion asked for the digits change at once. A key under the controls names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `odometer--counter`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its display, its controls and its key.
 *
 * @example
 * ```tsx
 * <Odometer />
 * ```
 */
export default function Odometer(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(odometerReducer, undefined, () =>
    initialOdometerState(START_VALUE, isMotionReduced),
  )
  const reelsRef = useRef<HTMLSpanElement>(null)
  const columns = useMemo(
    () => planColumns(state.previous, state.value, state.isRolling),
    [state.previous, state.value, state.isRolling],
  )
  useRoll(reelsRef, columns, state.isRolling, state.rollId, dispatch)
  const phase = phaseOf(state)

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Odometer</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Change the value and each digit that changes rolls to its new digit.
            Use the buttons, or type in the field and use its arrow keys.
          </p>
        </header>
        <StatusPanel
          isMotionReduced={state.isMotionReduced}
          message={state.message}
          phaseName={PHASE_NAMES[phase]}
        />
        <section aria-labelledby="odometer-label" className={DISPLAY_CLASS}>
          <p className={DISPLAY_LABEL_CLASS} id="odometer-label">
            {COUNT_LABEL}
          </p>
          <span className="sr-only" data-odometer-value="" role="status">
            {COUNT_LABEL}: {formatValue(state.value)}
          </span>
          <Reels columns={columns} phase={phase} reelsRef={reelsRef} />
        </section>
        <OdometerControls
          onField={(value) => {
            dispatch({ type: 'field', value })
          }}
          onRandom={() => {
            dispatch({ type: 'set', value: randomValueOf(Math.random) })
          }}
          onSet={(value) => {
            dispatch({ type: 'set', value })
          }}
          value={state.value}
        />
        <StateKey />
      </div>
    </AppScreen>
  )
}
