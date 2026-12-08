import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  CSS_LINE_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  POSE_EXAMPLE_CLASS,
  READOUT_CLASS,
} from './class-names.ts'
import { MiniCard } from './MiniCard.tsx'
import { PoseDiagrams } from './PoseDiagrams.tsx'
import { StateKey } from './StateKey.tsx'
import {
  MAX_TILT_DEG,
  PERSPECTIVE_PX,
  PHASE_NAMES,
  cardTransform,
  describeAngle,
  initialTiltState,
  phaseOf,
  tiltFromPoint,
  tiltReducer,
} from './tilt-model.ts'
import { TiltCard } from './TiltCard.tsx'
import { TiltControls } from './TiltControls.tsx'

/**
 * The pose the reduced-motion example shows: where a pointer at the upper right of a card 320 by 224 would turn it. It is
 * worked out once, by the same function that turns a real pointer.
 */
const EXAMPLE_POSE = tiltFromPoint(260, 56, 320, 224)

/** The sentence the status panel holds when less motion is asked for: the card does not turn, so no sentence about turning is true. */
const REDUCED_MESSAGE =
  'Less motion is asked for, so the card stays flat. The numbers and the two diagrams show the pose it would take.'

/**
 * 3D tilt: a made-up ferry pass that turns toward the pointer under a perspective, up to 12° on each axis, with a glare that
 * follows the way it faces. A mouse tilts it by hovering, a finger by dragging, and the arrow keys (or five buttons) by
 * steps; letting go lays it flat. The angles are written out, with the CSS that makes them and two small diagrams of the
 * pose. With less motion asked for the card stays flat, and a pose picture and the diagrams still show the angle. A key under
 * the card names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `three-d-tilt--ferry-pass`. The state
 * a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its status, its card, its numbers, its buttons and its key.
 *
 * @example
 * ```tsx
 * <ThreeDTilt />
 * ```
 */
export default function ThreeDTilt(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(tiltReducer, undefined, initialTiltState)
  const { tilt } = state

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">3D tilt</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Move over the card, drag it with a finger, or focus it and press the
            arrow keys. It turns toward you, up to {String(MAX_TILT_DEG)}°.
          </p>
        </header>
        <EffectStatus
          detail={
            isMotionReduced
              ? 'The card stays flat; the angles still show'
              : `Limit ±${String(MAX_TILT_DEG)}° on each axis`
          }
          message={isMotionReduced ? REDUCED_MESSAGE : state.message}
          phaseName={PHASE_NAMES[phaseOf(state, isMotionReduced)]}
        />
        <section aria-label="Tilt card" className={PANEL_CLASS}>
          <TiltCard
            isMotionReduced={isMotionReduced}
            isTracking={state.isTracking}
            onKey={(key) => {
              dispatch({ type: 'key', key })
            }}
            onPoint={dispatch}
            onRelease={() => {
              dispatch({ type: 'release' })
            }}
            tilt={tilt}
          />
          <p className={READOUT_CLASS} data-tilt-readout="">
            rotateX {describeAngle(tilt.rotateX)} · rotateY{' '}
            {describeAngle(tilt.rotateY)}
          </p>
          <p className={CSS_LINE_CLASS} data-tilt-css="">
            perspective: {String(PERSPECTIVE_PX)}px on the parent; transform:{' '}
            {isMotionReduced ? 'none (not applied)' : cardTransform(tilt)} on
            the card
          </p>
          <PoseDiagrams tilt={tilt} />
          {/* Less motion asked for: the card is flat, so a pose picture shows what the tilt is */}
          {isMotionReduced ? (
            <div className={POSE_EXAMPLE_CLASS} data-pose-example="">
              <MiniCard id="pose-example" tilt={EXAMPLE_POSE} />
              <p className="max-w-[572px] text-sm text-neutral-300">
                Example pose: a pointer at the upper right of the card turns it
                to this. With motion allowed, the card takes the pose by itself.
              </p>
            </div>
          ) : null}
        </section>
        <TiltControls
          onKey={(key) => {
            dispatch({ type: 'key', key })
          }}
          tilt={tilt}
        />
        <StateKey />
      </div>
    </AppScreen>
  )
}
