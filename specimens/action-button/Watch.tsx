import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  BUTTON_CLASS,
  DEVICE_ROW_CLASS,
  HINT_CLASS,
  MESSAGE_CLASS,
  PAGE_CLASS,
  SCREEN_BUTTON_CLASS,
  SCREEN_CLASS,
  SIDE_KEY_CLASS,
  WATCH_BODY_CLASS,
  WATCH_KEYS_CLASS,
  WATCH_KEY_CLASS,
} from './class-names.ts'
import { WatchStateKey } from './StateKey.tsx'
import {
  WATCH_ACTIONS,
  initialWatchKeyState,
  watchActionOf,
  watchKeyReducer,
} from './watch-key-model.ts'

/** The choices of the settings list, as the radio row takes them. */
const WATCH_CHOICES = WATCH_ACTIONS.map((action) => ({
  value: action.id,
  label: action.label,
}))

/** What the screen says about each phase of the workout, as one word. */
const PHASE_WORDS = {
  idle: 'Ready',
  active: 'Running',
  paused: 'Paused',
} as const

/**
 * Action button, Watch: a made-up watch with two keys on its right edge, the Action button and a side key. The reader
 * picks the workout the Action button starts (run, swim, hike). A first press starts it, a later press does a secondary
 * function that supports it (a mark), and both keys together pause it and carry it on. The workout is ended from the
 * screen with a button, not with a key. The keys are drawn from scratch and copy no device.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `action-button--watch`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its settings, its watch and its key of states.
 *
 * @example
 * ```tsx
 * <Watch />
 * ```
 */
export default function Watch(): ReactElement {
  const [state, dispatch] = useReducer(
    watchKeyReducer,
    undefined,
    initialWatchKeyState,
  )
  const workout = watchActionOf(state.assigned)

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Action button: a watch
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Choose the workout, then press the orange key. Press again for the
            secondary function, or press both keys together to pause.
          </p>
        </header>

        <RadioRow
          choices={WATCH_CHOICES}
          label="Action button is set to"
          onChange={(action) => {
            dispatch({ type: 'assign', action })
          }}
          value={state.assigned}
        />

        <div className={DEVICE_ROW_CLASS}>
          <div className={WATCH_BODY_CLASS}>
            <div className={SCREEN_CLASS}>
              <p className="text-xs opacity-80">{workout.label}</p>
              <p
                className="text-xl font-semibold"
                data-workout-phase={state.phase}
              >
                {PHASE_WORDS[state.phase]}
              </p>
              <p className={MESSAGE_CLASS} role="status">
                {state.message}
              </p>
              <button
                className={SCREEN_BUTTON_CLASS}
                disabled={state.phase === 'idle'}
                onClick={() => {
                  dispatch({ type: 'end' })
                }}
                type="button"
              >
                End workout
              </button>
            </div>
          </div>
          <div className={WATCH_KEYS_CLASS}>
            <button
              aria-label="Action button, press once"
              className={WATCH_KEY_CLASS}
              onClick={() => {
                dispatch({ type: 'press' })
              }}
              type="button"
            >
              Action
            </button>
            <span aria-hidden="true" className={SIDE_KEY_CLASS}>
              Side
            </span>
          </div>
        </div>

        <p className={HINT_CLASS}>
          The orange key is the Action button. The grey key is the side key,
          which only counts together with the Action button.
        </p>
        <div>
          <button
            className={BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'pressBoth' })
            }}
            type="button"
          >
            Press both keys together
          </button>
        </div>

        <WatchStateKey />
      </div>
    </AppScreen>
  )
}
