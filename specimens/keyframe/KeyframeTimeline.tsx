import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  CODE_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  PANEL_TITLE_CLASS,
  READOUT_CLASS,
  REDUCED_NOTE_CLASS,
  STATUS_PANEL_ROOM_CLASS,
} from './class-names.ts'
import {
  DURATION_MS,
  PHASE_NAMES,
  cssOf,
  describePose,
  initialKeyframeState,
  keyframeReducer,
  phaseOf,
  poseAt,
  wordingFor,
} from './keyframe-model.ts'
import { KeyframeControls } from './KeyframeControls.tsx'
import { Stage } from './Stage.tsx'
import { StateKey } from './StateKey.tsx'
import { Timeline } from './Timeline.tsx'
import { usePlayback } from './use-playback.ts'
import { ValuesPanel } from './ValuesPanel.tsx'

/**
 * Keyframe: a made-up timeline from 0 to 1000 ms for a box that moves along a lane and fades. Each diamond on the timeline
 * is a keyframe, a time at which the box's position and opacity are pinned; the frames between two keyframes are worked out
 * in a straight line and drawn as faint boxes every 100 ms. The reader drags a diamond (or focuses it and presses the arrow
 * keys) to move the keyframe in time, sets its values with two sliders, adds up to four keyframes, scrubs the playhead by
 * pointer or keys, and plays the animation. The same keyframes are written out as CSS. With less motion asked for, Play is
 * off and the playhead still scrubs. A key under the code names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `keyframe--timeline`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its status, its stage, its timeline, its buttons, its sliders, its code and its key.
 *
 * @example
 * ```tsx
 * <KeyframeTimeline />
 * ```
 */
export default function KeyframeTimeline(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(
    keyframeReducer,
    undefined,
    initialKeyframeState,
  )
  usePlayback(state.isPlaying, dispatch)
  const pose = poseAt(state.keyframes, state.playheadMs)
  // The words that name Play as a way to move the animation follow the reader's motion setting, as it is now
  const words = wordingFor(state.message, isMotionReduced)

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Keyframe</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            {words.lead}
          </p>
        </header>
        <EffectStatus
          detail={`Playhead ${String(Math.round(state.playheadMs))} ms of ${String(DURATION_MS)}`}
          message={words.message}
          panelClassName={STATUS_PANEL_ROOM_CLASS}
          phaseName={PHASE_NAMES[phaseOf(state, isMotionReduced)]}
        />
        <section aria-label="Animation" className={PANEL_CLASS}>
          <h2 className={PANEL_TITLE_CLASS}>Stage and timeline</h2>
          <Stage keyframes={state.keyframes} playheadMs={state.playheadMs} />
          <p className={READOUT_CLASS} data-playhead-readout="">
            At {String(Math.round(state.playheadMs))} ms: {describePose(pose)}
          </p>
          <Timeline dispatch={dispatch} state={state} />
        </section>
        <KeyframeControls
          dispatch={dispatch}
          isMotionReduced={isMotionReduced}
          state={state}
        />
        {/* Less motion asked for: nothing plays by itself, and the reader is told how to look at the frames */}
        {isMotionReduced ? (
          <p className={REDUCED_NOTE_CLASS} data-reduced-note="">
            Less motion is asked for, so Play is off and nothing moves by
            itself. Drag the playhead, or focus it and press the arrow keys, to
            see every frame.
          </p>
        ) : null}
        <section aria-label="Keyframe values" className={PANEL_CLASS}>
          <h2 className={PANEL_TITLE_CLASS}>Values of the selected keyframe</h2>
          <ValuesPanel dispatch={dispatch} state={state} />
        </section>
        <section aria-label="The same as CSS" className={PANEL_CLASS}>
          <h2 className={PANEL_TITLE_CLASS}>The same keyframes as CSS</h2>
          <pre className={CODE_CLASS} data-css="">
            {cssOf(state.keyframes)}
          </pre>
        </section>
        <StateKey intro={words.keyIntro} />
      </div>
    </AppScreen>
  )
}
