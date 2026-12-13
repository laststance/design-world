import type { Dispatch, ReactElement, RefObject } from 'react'

import {
  BOARD_CLASS,
  BOARD_HINT_CLASS,
  GUIDE_LINE_CLASS,
  MISS_MARK_CLASS,
  START_BUTTON_CLASS,
  TARGET_CLASS,
} from './class-names.ts'
import {
  START_CENTRE,
  START_UNITS,
  conditionLabel,
  inputKindOf,
  isTrialRunning,
  positionOnBoard,
} from './fitts-model.ts'
import type { FittsAction, FittsState } from './fitts-model.ts'

/** A point of a board, in hundredths of its side from its top left corner. */
interface BoardPoint {
  readonly x: number
  readonly y: number
}

/**
 * The dashed line from Start to the target, which shows the distance the law is about. It lies under Start and the
 * target, across the whole board, in the board's own hundredths.
 *
 * The board draws it while a target shows, and the state key's Target shown sample draws the same line, so that the
 * picture of the state cannot drift from the board (#980).
 *
 * @param props - Where the line starts (Start's centre) and where it ends (the target's centre).
 * @returns The line, in a drawing that takes no press.
 *
 * @example
 * ```tsx
 * <GuideLine from={START_CENTRE} to={trial.placement} />
 * ```
 */
export function GuideLine({
  from,
  to,
}: {
  readonly from: BoardPoint
  readonly to: BoardPoint
}): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
      preserveAspectRatio="none"
      viewBox="0 0 100 100"
    >
      <line
        className={GUIDE_LINE_CLASS}
        stroke="currentColor"
        strokeDasharray="5 5"
        vectorEffect="non-scaling-stroke"
        x1={from.x}
        x2={to.x}
        y1={from.y}
        y2={to.y}
      />
    </svg>
  )
}

/** What {@link Board} draws and what it reports. */
interface BoardProps {
  /** The state: which target is on show, and where. */
  readonly state: FittsState
  /** The reducer's dispatch: the board reports every press to it with the time it happened. */
  readonly dispatch: Dispatch<FittsAction>
  /** The Start button's ref, so that a keyboard press on the target can hand the focus back to Start. */
  readonly startRef: RefObject<HTMLButtonElement | null>
}

/**
 * The board of the specimen: a made-up screen with the Start button at the bottom, and the target that shows after Start
 * at the size and the distance of the trial. A press on the target, with a mouse, a pen or a finger, is a hit at the
 * moment the button goes down; an Enter or a Space on the focused target is a hit by the keyboard; a press on the board
 * outside any button is a miss, marked where it landed.
 *
 * The specimen draws it beside the results. The target comes right after Start in the tab order, so a keyboard reader
 * reaches it with one Tab.
 *
 * @param props - The state, the reducer's dispatch and the Start button's ref.
 * @returns The board.
 *
 * @example
 * ```tsx
 * <Board dispatch={dispatch} startRef={startRef} state={state} />
 * ```
 */
export function Board({ state, dispatch, startRef }: BoardProps): ReactElement {
  const isRunning = isTrialRunning(state.phase)
  const trial = state.active
  // The cross shows only while a miss is the last thing that happened
  const lastMiss = trial?.lastMiss ?? null
  return (
    <div
      className={BOARD_CLASS}
      data-fitts-board=""
      onPointerDown={(event) => {
        // Only a main-button press on the bare board while a target shows is a miss
        if (!isRunning || event.button !== 0) {
          return
        }
        // A press on a button is the button's own business: Start while a target shows is no miss
        if (
          event.target instanceof Element &&
          event.target.closest('button') !== null
        ) {
          return
        }
        dispatch({
          type: 'miss',
          ...positionOnBoard(
            event.clientX,
            event.clientY,
            event.currentTarget.getBoundingClientRect(),
          ),
        })
      }}
    >
      <p aria-hidden="true" className={BOARD_HINT_CLASS}>
        Parcel desk
      </p>
      {trial === null ? null : (
        <GuideLine from={START_CENTRE} to={trial.placement} />
      )}
      <button
        aria-disabled={isRunning}
        className={START_BUTTON_CLASS}
        data-fitts-start=""
        onClick={() => {
          // While a target shows, Start has nothing to do
          if (isRunning) {
            return
          }
          dispatch({ type: 'start', at: performance.now() })
        }}
        ref={startRef}
        style={{
          left: `${START_CENTRE.x}%`,
          top: `${START_CENTRE.y}%`,
          width: `${START_UNITS}%`,
        }}
        type="button"
      >
        Start
      </button>
      {trial === null ? null : (
        <button
          aria-label={`Target: ${conditionLabel(trial.condition).toLowerCase()}`}
          className={TARGET_CLASS}
          data-fitts-target=""
          onClick={(event) => {
            // A click with no pointer behind it is the keyboard's Enter or Space, or a screen reader's activation
            if (event.detail !== 0) {
              return
            }
            dispatch({
              type: 'press',
              at: performance.now(),
              input: 'keyboard',
            })
            // The target leaves with the press: hand the focus back to Start, or the keyboard reader loses its place
            startRef.current?.focus()
          }}
          onPointerDown={(event) => {
            // The board counts the presses outside the target: this one is the target's own
            event.stopPropagation()
            // A right or middle button is no press on a target
            if (event.button !== 0) {
              return
            }
            dispatch({
              type: 'press',
              at: performance.now(),
              input: inputKindOf(event.pointerType),
            })
          }}
          style={{
            left: `${trial.placement.x}%`,
            top: `${trial.placement.y}%`,
            width: `${trial.placement.width}%`,
          }}
          type="button"
        >
          Press
        </button>
      )}
      {lastMiss === null ? null : (
        <span
          aria-hidden="true"
          className={MISS_MARK_CLASS}
          data-fitts-miss=""
          style={{ left: `${lastMiss.x}%`, top: `${lastMiss.y}%` }}
        >
          ✕
        </span>
      )}
    </div>
  )
}
