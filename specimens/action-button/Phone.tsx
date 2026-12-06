import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  BUTTON_CLASS,
  CHIPS_CLASS,
  CHIP_CLASS,
  DEVICE_ROW_CLASS,
  HINT_CLASS,
  MESSAGE_CLASS,
  METER_FILL_CLASS,
  METER_TRACK_CLASS,
  PAGE_CLASS,
  PHONE_BODY_CLASS,
  PHONE_KEY_CLASS,
  SCREEN_CLASS,
} from './class-names.ts'
import {
  HOLD_MS,
  PHONE_ACTIONS,
  labelOfPhoneAction,
} from './phone-key-model.ts'
import { PhoneStateKey } from './StateKey.tsx'
import { usePhoneKey } from './use-phone-key.ts'

/** The choices of the settings list, as the radio row takes them. */
const PHONE_CHOICES = PHONE_ACTIONS.map((action) => ({
  value: action.id,
  label: action.label,
}))

/**
 * Action button, Phone: a made-up phone with a hardware key on its left edge. The reader picks the action the key runs
 * (silence the ringer, turn the light on, start a note, start a timer) and holds the key down with a pointer, a finger or
 * the Space and Enter keys. A meter fills while the key is held; held long enough, the action runs and the screen says
 * what it did, and let go early, nothing runs and the screen says that. A button runs the same action for a reader who
 * cannot hold a key. The key is drawn from scratch and copies no device.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `action-button--phone`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its settings, its phone and its key of states.
 *
 * @example
 * ```tsx
 * <Phone />
 * ```
 */
export default function Phone(): ReactElement {
  const phone = usePhoneKey()
  const { state } = phone

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Action button: a phone
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Choose what the key does, then hold the orange key on the left edge.
            The action runs only if the hold lasts long enough.
          </p>
        </header>

        <RadioRow
          choices={PHONE_CHOICES}
          label="Action button is set to"
          onChange={phone.assign}
          value={state.assigned}
        />

        <div className={DEVICE_ROW_CLASS}>
          <button
            aria-label="Action button, hold to run"
            className={PHONE_KEY_CLASS}
            data-hold={state.hold}
            type="button"
            {...phone.keyProps}
          >
            Action
          </button>
          <div className={PHONE_BODY_CLASS}>
            <div className={SCREEN_CLASS} data-light={state.isLightOn}>
              <p className="text-xs opacity-80">
                {labelOfPhoneAction(state.assigned)}
              </p>
              <div className={CHIPS_CLASS}>
                <span className={CHIP_CLASS} data-on={state.isSilent}>
                  Silent
                </span>
                <span className={CHIP_CLASS} data-on={state.isLightOn}>
                  Light
                </span>
                <span className={CHIP_CLASS} data-on={state.noteCount > 0}>
                  Notes {state.noteCount}
                </span>
                <span className={CHIP_CLASS} data-on={state.isTimerRunning}>
                  Timer
                </span>
              </div>
              <p
                className={MESSAGE_CLASS}
                data-hold-phase={state.hold}
                role="status"
              >
                {state.message}
              </p>
              <span aria-hidden="true" className={METER_TRACK_CLASS}>
                <span
                  className={METER_FILL_CLASS}
                  data-hold={state.hold}
                  // The meter takes the hold's own time to fill, and goes back quickly when the key comes up
                  style={{
                    transitionDuration:
                      state.hold === 'holding' ? `${HOLD_MS}ms` : '100ms',
                  }}
                />
              </span>
            </div>
          </div>
        </div>

        <p className={HINT_CLASS}>
          Hold the key until the meter is full. This specimen waits{' '}
          {HOLD_MS / 1000} seconds; let go early and nothing runs.
        </p>
        <div>
          <button
            className={BUTTON_CLASS}
            onClick={phone.runWithoutHold}
            type="button"
          >
            Run without holding
          </button>
        </div>

        <PhoneStateKey />
      </div>
    </AppScreen>
  )
}
