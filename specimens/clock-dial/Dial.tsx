import type {
  ActionDispatch,
  HTMLAttributes,
  KeyboardEvent,
  PointerEvent,
  ReactElement,
} from 'react'

import { countWords } from '../../lib/count-words.ts'

import {
  DIAL_CLASS,
  HAND_CLASS,
  HAND_LINE_CLASS,
  HUB_CLASS,
  KNOB_CLASS,
  NUMBER_CLASS,
} from './class-names.ts'
import {
  angleOfHour,
  angleOfMinute,
  angleOfPoint,
  placeOnFace,
} from './dial-geometry.ts'
import { isHourOpen, valueForKey, valueOfAngle } from './time-model.ts'
import type { Period, PickerAction, PickerState, Step } from './time-model.ts'

/** How far from the middle of the face the numbers stand and the hand reaches, as a share of the face's width. */
const NUMBER_RADIUS = 39

/** The hours on the face, in order, and the minutes the face marks, every fifth. */
const HOURS = Array.from({ length: 12 }, (_, index) => index + 1)
const MARKED_MINUTES = Array.from({ length: 12 }, (_, index) => index * 5)

/** What {@link DialFace} draws. */
interface DialFaceProps extends HTMLAttributes<HTMLDivElement> {
  /** Which of the two the face sets: the numbers are hours or marked minutes. */
  readonly step: Step
  /** The angle the hand is drawn at, not wrapped into one turn so that it turns the short way. */
  readonly handAngle: number
  /** The words the knob shows: the hour or the minute. */
  readonly knobWords: string
  /** Before noon or after, which decides what hours are closed. */
  readonly period: Period
  /** Whether a pointer has hold of the face. */
  readonly isDragging: boolean
}

/**
 * Draws the face: the numbers, the hand with its knob and the dot at the middle. It is a drawing only; {@link Dial} adds
 * the pointer and the keyboard, and the state key draws small ones with nothing added. The numbers of closed hours are
 * struck out.
 *
 * @param props - The step, the hand's angle, the knob's words, the period, whether it is dragged and the attributes the
 * box takes.
 * @returns The face.
 *
 * @example
 * ```tsx
 * <DialFace handAngle={270} isDragging={false} knobWords="9" period="AM" step="hour" />
 * ```
 */
export function DialFace({
  step,
  handAngle,
  knobWords,
  period,
  isDragging,
  className,
  ...rest
}: DialFaceProps): ReactElement {
  const numbers = step === 'hour' ? HOURS : MARKED_MINUTES
  return (
    <div className={className ?? DIAL_CLASS} {...rest}>
      {numbers.map((value) => {
        const place = placeOnFace(
          step === 'hour' ? angleOfHour(value) : angleOfMinute(value),
          NUMBER_RADIUS,
        )
        const isClosed = step === 'hour' && !isHourOpen(value, period)
        return (
          <span
            aria-hidden="true"
            className={NUMBER_CLASS}
            data-closed={isClosed ? '' : undefined}
            key={value}
            style={{
              left: `${String(place.left)}%`,
              top: `${String(place.top)}%`,
            }}
          >
            {step === 'hour' ? value : String(value).padStart(2, '0')}
          </span>
        )
      })}
      <span
        aria-hidden="true"
        className={HAND_CLASS}
        data-dragging={isDragging ? '' : undefined}
        style={{ transform: `rotate(${String(handAngle)}deg)` }}
      >
        <span className={HAND_LINE_CLASS} />
        <span
          className={KNOB_CLASS}
          data-dragging={isDragging ? '' : undefined}
          style={{
            top: `-${String(NUMBER_RADIUS)}cqw`,
            transform: `translate(-50%, -50%) rotate(${String(-handAngle)}deg)`,
          }}
        >
          {knobWords}
        </span>
      </span>
      <span aria-hidden="true" className={HUB_CLASS} />
    </div>
  )
}

/** What {@link Dial} draws. */
interface DialProps {
  /** The picker's state. */
  readonly state: PickerState
  /** Moves the picker on. */
  readonly dispatch: ActionDispatch<[action: PickerAction]>
}

/**
 * The face that sets the time: a slider the pointer drags and the keyboard steps. A press or a drag sets the hour (or
 * the minute) under the pointer and turns the hand to it, and lifting the pointer after an hour moves on to the minute.
 * The arrow keys step, Page Up and Page Down step by more, Home and End go to the ends, and Enter sets the step: the
 * hour moves on to the minute, the minute sets the time. A touch is the same as a mouse: the face takes the finger.
 *
 * The picker renders it once.
 *
 * @param props - The picker's state and its dispatcher.
 * @returns The face as a slider.
 *
 * @example
 * ```tsx
 * <Dial dispatch={dispatch} state={state} />
 * ```
 */
export function Dial({ state, dispatch }: DialProps): ReactElement {
  const { step, time, handAngle, isDragging } = state
  const isHour = step === 'hour'
  const value = isHour ? time.hour : time.minute
  const knobWords = isHour
    ? String(time.hour)
    : String(time.minute).padStart(2, '0')
  const pick = (event: PointerEvent<HTMLDivElement>): void => {
    const box = event.currentTarget.getBoundingClientRect()
    const angle = angleOfPoint(
      { x: box.left + box.width / 2, y: box.top + box.height / 2 },
      { x: event.clientX, y: event.clientY },
    )
    dispatch({ type: 'pick', step, value: valueOfAngle(step, angle) })
  }
  const press = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Enter and Space set the step
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      dispatch({ type: 'confirm' })
      return
    }
    const next = valueForKey(event.key, state)
    // A key the face does not take stays the browser's
    if (next !== null) {
      event.preventDefault()
      dispatch({ type: 'pick', step, value: next })
    }
  }
  return (
    <DialFace
      aria-label={isHour ? 'Hour' : 'Minute'}
      aria-valuemax={isHour ? 12 : 59}
      aria-valuemin={isHour ? 1 : 0}
      aria-valuenow={value}
      aria-valuetext={
        isHour
          ? `${String(time.hour)} ${time.period}`
          : countWords(time.minute, 'minute', 'minutes')
      }
      handAngle={handAngle}
      isDragging={isDragging}
      knobWords={knobWords}
      onKeyDown={press}
      onLostPointerCapture={() => {
        dispatch({ type: 'drag', isDragging: false })
      }}
      onPointerDown={(event) => {
        // Only the main button or a finger drags the face
        if (event.button !== 0) {
          return
        }
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.focus()
        dispatch({ type: 'drag', isDragging: true })
        pick(event)
      }}
      onPointerMove={(event) => {
        // A pointer that is not down only passes over the face
        if (isDragging) {
          pick(event)
        }
      }}
      onPointerUp={() => {
        dispatch({ type: 'release' })
      }}
      period={time.period}
      role="slider"
      step={step}
      tabIndex={0}
    />
  )
}
