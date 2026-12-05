import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'

import { NOTE_CLASS } from './class-names.ts'
import { Dial } from './Dial.tsx'
import { StateKey } from './StateKey.tsx'
import {
  CLOSED_HOURS_NOTE,
  initialPickerState,
  pickerReducer,
} from './time-model.ts'
import { TimeFields } from './TimeFields.tsx'

/**
 * Clock dial, Hour then minute: a round face that sets a time in two steps. A press or a drag sets the hour under the
 * pointer and turns the hand to it (always the short way round the top), and lifting the pointer moves on to the minute.
 * Beside the face an hour field, a minute field and AM and PM buttons take the same time by typing. The face is a slider
 * for the keyboard: the arrows step, Page Up and Page Down step by more, Home and End go to the ends, and Enter sets the
 * step. Hours the desk is closed in are struck out and refused, and a field that holds no time says so in words.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `clock-dial--hour-then-minute`.
 * The state a specimen starts in makes no difference to a picker, so it takes no props.
 *
 * @returns The page with the fields, the face, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <Picker />
 * ```
 */
export default function Picker(): ReactElement {
  const [state, dispatch] = useReducer(
    pickerReducer,
    undefined,
    initialPickerState,
  )
  return (
    <AppScreen>
      <PickerPage
        lead="Drag the hand to the hour, then to the minute. Or type in the fields, or focus the face and use the arrow keys and Enter."
        title="Booking time"
      >
        <section className="flex max-w-3xl flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <TimeFields dispatch={dispatch} state={state} />
          <div className="flex flex-col items-center gap-3">
            <Dial dispatch={dispatch} state={state} />
            <p className={NOTE_CLASS}>{CLOSED_HOURS_NOTE}</p>
          </div>
        </section>
        <p className="min-h-5 text-sm text-neutral-100" role="status">
          {state.invalidField === null ? state.message : ''}
        </p>
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}
