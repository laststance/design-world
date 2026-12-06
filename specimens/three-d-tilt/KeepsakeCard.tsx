import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  KEEPSAKE_ANGLE_CLASS,
  KEEPSAKE_PAGE_CLASS,
  KEEPSAKE_READOUT_CLASS,
  KEEPSAKE_ROW_CLASS,
  KEEPSAKE_TABLE_CLASS,
} from './keepsake-class-names.ts'
import { KeepsakeKey } from './KeepsakeKey.tsx'
import { KeepsakeStage } from './KeepsakeStage.tsx'
import { ReplyForm } from './ReplyForm.tsx'
import {
  MAX_TILT_DEG,
  PHASE_NAMES,
  describeAngle,
  initialTiltState,
  phaseOf,
  tiltReducer,
} from './tilt-model.ts'
import { TiltControls } from './TiltControls.tsx'

/** The sentence the status panel holds when less motion is asked for: the card does not lean, so no sentence about leaning is true. */
const REDUCED_MESSAGE =
  'Less motion is asked for, so the card and its shadow stay flat.'

/**
 * 3D tilt, keepsake card: a tall invitation card that leans toward the pointer as one rigid plate, with its shadow sliding
 * the other way, and settles flat when the pointer leaves. The reply form beside it never moves: only the card turns. A
 * mouse leans it by hovering, a finger by dragging sideways (a finger may still scroll the page up and down over it), and
 * the arrow keys or five buttons by steps. With less motion asked for the card stays flat. A key under the card names every
 * state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `three-d-tilt--keepsake-card-tilt`.
 * The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its card, its form, its status and its key.
 *
 * @example
 * ```tsx
 * <KeepsakeCard />
 * ```
 */
export default function KeepsakeCard(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(tiltReducer, undefined, initialTiltState)
  const { tilt } = state

  return (
    <AppScreen>
      <div className={KEEPSAKE_PAGE_CLASS}>
        <h1 className="text-sm font-semibold text-neutral-200">
          Invitation to the lantern night
        </h1>
        <div className={KEEPSAKE_ROW_CLASS}>
          <section
            aria-label="Invitation card"
            className={KEEPSAKE_TABLE_CLASS}
          >
            <KeepsakeStage
              isMotionReduced={isMotionReduced}
              isSettling={!state.isTracking && state.source === 'none'}
              onKey={(key) => {
                dispatch({ type: 'key', key })
              }}
              onPoint={dispatch}
              onRelease={() => {
                dispatch({ type: 'release' })
              }}
              tilt={tilt}
            />
            <p className={KEEPSAKE_READOUT_CLASS} data-tilt-readout="">
              rotateX{' '}
              <span className={KEEPSAKE_ANGLE_CLASS}>
                {describeAngle(tilt.rotateX)}
              </span>{' '}
              · rotateY{' '}
              <span className={KEEPSAKE_ANGLE_CLASS}>
                {describeAngle(tilt.rotateY)}
              </span>
            </p>
          </section>
          <ReplyForm />
        </div>
        <EffectStatus
          detail={
            isMotionReduced
              ? 'The card stays flat'
              : `Limit ±${String(MAX_TILT_DEG)}° on each axis`
          }
          message={isMotionReduced ? REDUCED_MESSAGE : state.message}
          phaseName={PHASE_NAMES[phaseOf(state, isMotionReduced)]}
        />
        <TiltControls
          onKey={(key) => {
            dispatch({ type: 'key', key })
          }}
          tilt={tilt}
        />
        <KeepsakeKey />
      </div>
    </AppScreen>
  )
}
