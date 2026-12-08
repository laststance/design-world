import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import { STATUS_PANEL_CLASS } from '../shared/transport-class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { canAnimate, hasCompositeAdd } from './additive-dom.ts'
import {
  DEMO_GAP_MS,
  PHASE_NAMES,
  additiveReducer,
  demoDirectionsFor,
  describePoint,
  destinationOf,
  initialAdditiveState,
  laneModesFor,
  phaseOf,
} from './additive-model.ts'
import type { Direction } from './additive-model.ts'
import { AdditiveControls } from './AdditiveControls.tsx'
import { LANES_CLASS, PAGE_CLASS } from './class-names.ts'
import { Lane } from './Lane.tsx'
import { StateKey } from './StateKey.tsx'
import { useMoves } from './use-moves.ts'

/**
 * Additive animation: two lanes, each with a box that moves 50 px when a direction is pressed, by the Web Animations API.
 * The Replace lane runs each move with `composite: 'replace'`, so a move that starts while another runs wins and the box
 * jumps; the Add lane runs it with `composite: 'add'`, so the moves are summed and the box carries on. A road is drawn for
 * each lane, with its jumps and its end, and a readout says the same in words. With less motion asked for, or in a browser
 * without the API, the boxes go straight to the end. A key under the lanes names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `additive-animation--lanes`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its status, its controls, its lanes and its key.
 *
 * @example
 * ```tsx
 * <AdditiveAnimation />
 * ```
 */
export default function AdditiveAnimation(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(
    additiveReducer,
    undefined,
    initialAdditiveState,
  )
  const { replaceRef, addRef } = useMoves(state, dispatch)
  const demoTimer = useRef<number | null>(null)

  // A demo that is waiting for its second press stops when the page goes
  useEffect(() => {
    return (): void => {
      // A demo that is waiting for its second press needs its timer cleared
      if (demoTimer.current !== null) {
        window.clearTimeout(demoTimer.current)
      }
    }
  }, [])

  /**
   * Presses a direction now: the lanes' modes are asked at the moment of the press, so that a reader who changes their
   * system's setting is obeyed from the next press on.
   *
   * @param direction - The direction.
   */
  function press(direction: Direction): void {
    dispatch({
      type: 'press',
      direction,
      nowMs: performance.now(),
      modes: laneModesFor({
        canAnimate: canAnimate(document.documentElement),
        hasComposite: hasCompositeAdd(),
        isMotionReduced,
      }),
    })
  }

  /** Presses two directions, the second 0.4 s after the first, while the first move is still running. */
  function demo(): void {
    const [first, second] = demoDirectionsFor(
      destinationOf(state.origin, state.presses),
    )
    press(first)
    // A demo that is still waiting is replaced, not doubled
    if (demoTimer.current !== null) {
      window.clearTimeout(demoTimer.current)
    }
    demoTimer.current = window.setTimeout(() => {
      press(second)
    }, DEMO_GAP_MS)
  }

  /** Puts both boxes back in the corner and drops a demo that is waiting. */
  function reset(): void {
    // The second press of a demo has no place after a reset
    if (demoTimer.current !== null) {
      window.clearTimeout(demoTimer.current)
      demoTimer.current = null
    }
    dispatch({ type: 'reset' })
  }

  const place = destinationOf(state.origin, state.presses)

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">
            Additive animation
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Press a direction, then press another while the box is still moving.
            Replace jumps; Add carries on.
          </p>
        </header>
        <EffectStatus
          detail={`Replace ends at ${describePoint(place)} · Add ends at ${describePoint(place)}`}
          message={state.message}
          panelClassName={`${STATUS_PANEL_CLASS} tabular-nums`}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        <AdditiveControls
          onDemo={demo}
          onPress={press}
          onReset={reset}
          place={place}
        />
        <div className={LANES_CLASS}>
          <Lane
            boxRef={replaceRef}
            code="composite: 'replace'"
            note="The newest move wins. It starts from the place the last move was going to, so a box that is still on its way jumps there."
            state={state}
            title="Replace"
            tone="replace"
          />
          <Lane
            boxRef={addRef}
            code="composite: 'add'"
            note="Every move adds its own distance to the others that are running. The box carries on from where it is."
            state={state}
            title="Add"
            tone="add"
          />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
