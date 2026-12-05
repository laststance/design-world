import { useId } from 'react'
import type { ActionDispatch, ChangeEvent, ReactElement } from 'react'

import {
  FIELD_CLASS,
  NOTE_CLASS,
  PERIOD_BUTTON_CLASS,
  PROBLEM_CLASS,
  TIME_ROW_CLASS,
} from './class-names.ts'
import type { Period, PickerAction, PickerState, Step } from './time-model.ts'

/** The two periods, in the order the buttons stand. */
const PERIODS: readonly Period[] = ['AM', 'PM']

/** What {@link TimeFields} draws. */
interface TimeFieldsProps {
  /** The picker's state. */
  readonly state: PickerState
  /** Moves the picker on. */
  readonly dispatch: ActionDispatch<[action: PickerAction]>
}

/** What {@link TimeField} draws. */
interface TimeFieldProps extends TimeFieldsProps {
  /** Which of the two it holds. */
  readonly field: Step
  /** The id of the sentence that says what the field wants. */
  readonly problemId: string
}

/**
 * One typed field, for the keyboard's way to the same time as the face: the hour or the minute. Focusing it turns the face
 * to that step, and typing a good number sets the time and turns the hand; text that is no time stays as typed, the field
 * is marked invalid and the sentence under the fields says what it wants.
 *
 * @param props - The field, the state, the dispatcher and the id of the problem sentence.
 * @returns The field.
 */
function TimeField({
  field,
  state,
  dispatch,
  problemId,
}: TimeFieldProps): ReactElement {
  const isHour = field === 'hour'
  return (
    <input
      aria-describedby={problemId}
      aria-invalid={state.invalidField === field}
      aria-label={isHour ? 'Hour' : 'Minute'}
      autoComplete="off"
      className={FIELD_CLASS}
      data-active={state.step === field ? '' : undefined}
      inputMode="numeric"
      maxLength={2}
      onBlur={() => {
        dispatch({ type: 'tidy' })
      }}
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        dispatch({ type: 'type', field, text: event.currentTarget.value })
      }}
      onFocus={() => {
        // Coming to a field turns the face to its step
        if (state.step !== field) {
          dispatch({ type: 'step', step: field })
        }
      }}
      type="text"
      value={isHour ? state.hourText : state.minuteText}
    />
  )
}

/**
 * The typed way to the time: an hour field, a minute field and the AM and PM buttons, with the sentence that says what a
 * field wants and the one that says which hours are closed. It is the keyboard's path to the same time the face sets,
 * and a field a person can type in or paste into.
 *
 * The picker renders it beside the face.
 *
 * @param props - The picker's state and its dispatcher.
 * @returns The fields, the period buttons and the sentences.
 *
 * @example
 * ```tsx
 * <TimeFields dispatch={dispatch} state={state} />
 * ```
 */
export function TimeFields({ state, dispatch }: TimeFieldsProps): ReactElement {
  const problemId = useId()
  return (
    <div className="flex flex-col gap-2">
      <div aria-label="Time" className={TIME_ROW_CLASS} role="group">
        <TimeField
          dispatch={dispatch}
          field="hour"
          problemId={problemId}
          state={state}
        />
        <span aria-hidden="true" className="text-4xl text-neutral-300">
          :
        </span>
        <TimeField
          dispatch={dispatch}
          field="minute"
          problemId={problemId}
          state={state}
        />
        <div aria-label="AM or PM" className="flex flex-col gap-1" role="group">
          {PERIODS.map((period) => (
            <button
              aria-pressed={state.time.period === period}
              className={PERIOD_BUTTON_CLASS}
              key={period}
              onClick={() => {
                dispatch({ type: 'period', period })
              }}
              type="button"
            >
              {period}
            </button>
          ))}
        </div>
      </div>
      <p className={PROBLEM_CLASS} id={problemId}>
        {state.invalidField === null ? '' : state.message}
      </p>
      <p className={NOTE_CLASS}>
        Type in the fields, or use the face: drag the hand, or use the arrow
        keys, then Enter.
      </p>
    </div>
  )
}
