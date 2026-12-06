import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { prefersReducedMotion } from '../shared/reduced-motion-query.ts'

import {
  clipReducer,
  initialClipState,
  PHASE_NAMES,
  playPromiseOf,
} from './autoplay-model.ts'
import type { Attempt, ClipPhase } from './autoplay-model.ts'
import {
  BAR_CLASS,
  BAR_LEVEL_CLASSES,
  BUTTON_CLASS,
  ICON_BUTTON_CLASS,
  CLIP_CLASS,
  CONTROLS_CLASS,
  DISC_CLASS,
  FACT_NAME_CLASS,
  FACT_VALUE_CLASS,
  FACTS_CLASS,
  LEVEL_KEYFRAMES,
  MESSAGE_CLASS,
  METER_CLASS,
  POSTER_CLASS,
  SQUARE_CLASS,
} from './class-names.ts'
import { SoundIcon } from './SoundIcon.tsx'
import { StateKey } from './StateKey.tsx'

/** The two requests a page can make when it loads, as the radio row offers them. */
const ATTEMPT_CHOICES: readonly {
  readonly value: Attempt
  readonly label: string
}[] = [
  { value: 'muted', label: 'Muted' },
  { value: 'with-sound', label: 'With sound' },
]

/**
 * Words the poster frame, the line over a clip that is not moving.
 *
 * @param phase - The state of the clip.
 * @returns The words; none while the clip plays.
 *
 * @example
 * ```ts
 * posterOf('blocked') // => 'Waiting for a press: the browser refused sound.'
 * ```
 */
function posterOf(phase: ClipPhase): string {
  // Each state that does not move says why it does not
  switch (phase) {
    case 'paused':
      return 'Paused.'
    case 'blocked':
      return 'Waiting for a press: the browser refused sound.'
    case 'held':
      return 'Waiting: reduced motion is on.'
    case 'playing':
      return ''
  }
}

/**
 * Autoplay: a made-up looping clip, drawn in CSS so that no picture or sound is borrowed, that tries to start by itself
 * the way a page's hero does. A radio chooses what the page asks for when it loads: a muted clip, which the browser
 * grants, or a clip with sound, which it refuses until a press. Pause and Play stop and start the loop, a Sound switch
 * turns the sound on (it is simulated and makes no noise, and a press on it is the gesture the policy wants), and a
 * reader whose system asks for less motion gets a clip that waits. A readout names what the `play()` call returned, and a
 * key under it names the four states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `autoplay--hero-loop`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the clip, its controls, its readout and the key.
 *
 * @example
 * ```tsx
 * <Autoplay />
 * ```
 */
export default function Autoplay(): ReactElement {
  const [state, dispatch] = useReducer(clipReducer, undefined, () =>
    initialClipState(prefersReducedMotion()),
  )
  const isPlaying = state.phase === 'playing'
  const poster = posterOf(state.phase)
  return (
    <AppScreen>
      <PickerPage
        lead="A clip that starts by itself. Choose what the page asks for, then use the controls the guidelines ask every moving thing to have."
        title="Autoplay"
      >
        <div
          className="flex flex-col gap-4"
          data-clip-phase={state.phase}
          data-clip-playing={isPlaying ? 'true' : 'false'}
        >
          <style>{LEVEL_KEYFRAMES}</style>
          <div aria-hidden="true" className={CLIP_CLASS}>
            <span
              className={`${SQUARE_CLASS} ${isPlaying ? '' : 'motion-safe:[animation-play-state:paused]'}`}
            />
            <span
              className={`${DISC_CLASS} ${isPlaying ? '' : 'motion-safe:[animation-play-state:paused]'}`}
            />
            {poster === '' ? null : <p className={POSTER_CLASS}>{poster}</p>}
          </div>
          <div className={CONTROLS_CLASS}>
            <button
              className={BUTTON_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: isPlaying ? 'pause' : 'play' })
              }}
              type="button"
            >
              {isPlaying ? 'Pause the loop' : 'Play the loop'}
            </button>
            <button
              aria-pressed={state.isSoundOn}
              className={ICON_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'sound' })
              }}
              type="button"
            >
              <SoundIcon isOn={state.isSoundOn} />
              Sound
            </button>
            <span
              aria-hidden="true"
              className={METER_CLASS}
              data-sound-meter=""
            >
              {/* The bars are drawn only while sound plays, in a room that is always there */}
              {state.isSoundOn && isPlaying
                ? BAR_LEVEL_CLASSES.map((level) => (
                    <span className={`${BAR_CLASS} ${level}`} key={level} />
                  ))
                : null}
            </span>
          </div>
          <RadioRow
            choices={ATTEMPT_CHOICES}
            label="Page asks for"
            onChange={(attempt) => {
              dispatch({
                type: 'load',
                attempt,
                isReduced: prefersReducedMotion(),
              })
            }}
            value={state.attempt}
          />
          <p className={MESSAGE_CLASS} role="status">
            {state.message}
          </p>
          <dl className={FACTS_CLASS}>
            <dt className={FACT_NAME_CLASS}>State</dt>
            <dd className={FACT_VALUE_CLASS}>{PHASE_NAMES[state.phase]}</dd>
            <dt className={FACT_NAME_CLASS}>play() promise</dt>
            <dd className={FACT_VALUE_CLASS}>{playPromiseOf(state)}</dd>
            <dt className={FACT_NAME_CLASS}>Sound</dt>
            <dd className={FACT_VALUE_CLASS}>
              {state.isSoundOn ? 'on (simulated, no audio is played)' : 'off'}
            </dd>
          </dl>
        </div>
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}
