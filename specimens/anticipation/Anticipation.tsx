import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  PHASE_NAMES,
  initialWindUpState,
  placeOf,
  windUpReducer,
} from './anticipation-model.ts'
import {
  CELL_CLASS,
  LEAD_CLASS,
  MOVES_GRID_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
  TITLE_CLASS,
} from './class-names.ts'
import { MoveCell } from './MoveCell.tsx'
import { Poses } from './Poses.tsx'
import { StateKey } from './StateKey.tsx'
import { useRun } from './use-run.ts'
import { WindUpControls } from './WindUpControls.tsx'

/** The sentence under the buttons while motion is allowed. */
const MOTION_ALLOWED_NOTE =
  'Motion is allowed: Go plays the move. Press it again to play it again, from the start.'

/** The sentence under the buttons while the reader's system asks for less motion. */
const MOTION_REDUCED_NOTE =
  'Your system asks for reduced motion: Go puts both icons at the end at once, with no wind-up and no travel. The three poses below still show the move.'

/**
 * Anticipation: two icons on two tracks, one that leans back 14 px before it travels and one that does not, played by the
 * Web Animations API. Go always plays the move from the start, however often it is pressed and whether or not a move is
 * running (the new run replaces the old one); At rest cancels the run and puts both icons back. With less motion asked for,
 * Go puts both icons at the end at once. Under the two moves stand the three poses of the move held still, and a key that
 * names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `anticipation--wind-up`. The state a
 * specimen starts in makes no difference here (the icons start at rest), so it takes no props.
 *
 * @returns The fake application with its buttons, its status, its two moves, its poses and its key.
 *
 * @example
 * ```tsx
 * <Anticipation />
 * ```
 */
export default function Anticipation(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(
    windUpReducer,
    undefined,
    initialWindUpState,
  )
  const { withWindUpRef, plainRef, play, stop } = useRun(dispatch)
  const place = placeOf(state.phase)

  /** Plays the move from the start: the reader's setting is asked at the moment of the press, so a change of it is obeyed at once. */
  function go(): void {
    // With less motion asked for no animation runs, and a run that is going stops where it is: the icons go to the end
    if (isMotionReduced) {
      stop()
    } else {
      play()
    }
    dispatch({ type: 'go', isMotionReduced })
  }

  /** Cancels the run and puts both icons back at the start. */
  function rest(): void {
    stop()
    dispatch({ type: 'rest' })
  }

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header data-specimen-head="">
          <h1 className={TITLE_CLASS}>Anticipation</h1>
          <p data-specimen-intro className={LEAD_CLASS}>
            A small move the other way, just before the main move, tells the eye
            what is about to happen. Press Go to play both icons, then compare.
          </p>
        </header>
        <section className={CELL_CLASS}>
          <WindUpControls onGo={go} onRest={rest} phase={state.phase} />
          <EffectStatus
            message={state.message}
            phaseName={PHASE_NAMES[state.phase]}
          />
          <p className={NOTE_CLASS}>
            {isMotionReduced ? MOTION_REDUCED_NOTE : MOTION_ALLOWED_NOTE}
          </p>
        </section>
        <div className={MOVES_GRID_CLASS}>
          <MoveCell
            iconRef={withWindUpRef}
            name="with-wind-up"
            note="The icon leans away from where it is going, so you see the move coming."
            place={place}
            title="With a wind-up"
            value="back 14 px, then forward, then settle: 900 ms"
          />
          <MoveCell
            iconRef={plainRef}
            name="no-wind-up"
            note="The same move and the same ending. It starts without warning."
            place={place}
            title="No wind-up"
            value="forward, then settle: 900 ms"
          />
        </div>
        <Poses />
        <StateKey />
      </div>
    </AppScreen>
  )
}
