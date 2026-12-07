import type { Dispatch, ReactElement } from 'react'

import { RadioRow } from '../shared/RadioRow.tsx'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROLS_CLASS,
} from '../shared/transport-class-names.ts'

import type { Phase, ReplayAction, ReplayState, Speed } from './replay-model.ts'

/** What {@link ReplayControls} draws. */
interface ReplayControlsProps {
  /** The name of the first choice, which also names its group for assistive technology (`Cards`, `Balls`). */
  readonly groupLabel: string
  /** The words of the choice that stands the things at their start (`At rest`, `Held up`). */
  readonly restLabel: string
  /** The words of the choice that plays the motion (`Move`, `Drop`). */
  readonly playLabel: string
  /** Where the specimen stands, and how fast. */
  readonly state: ReplayState
  /** Gives the reader's choice to the specimen's reducer. */
  readonly dispatch: Dispatch<ReplayAction>
  /** The sentence that says what the last press did, spoken politely and shown under the controls. */
  readonly status: string
}

/** The choices of the speed. */
const SPEED_CHOICES: readonly {
  readonly value: Speed
  readonly label: string
}[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'slow', label: 'Four times slower' },
]

/**
 * The controls of a motion that plays once: a choice between the things at rest and played, a choice of speed, and a
 * Replay button that plays the motion again from its start in one press. The choice cannot do that: choosing what is
 * already chosen does nothing, so a second play would take two presses.
 *
 * Arc motion and Bounce draw it.
 *
 * @param props - The words of the choices, the state, the reducer's dispatch and the status line.
 * @returns The controls, with their status.
 *
 * @example
 * ```tsx
 * <ReplayControls groupLabel="Cards" restLabel="At rest" playLabel="Move" state={state} dispatch={dispatch} status="At rest." />
 * ```
 */
export function ReplayControls({
  groupLabel,
  restLabel,
  playLabel,
  state,
  dispatch,
  status,
}: ReplayControlsProps): ReactElement {
  const phaseChoices: readonly {
    readonly value: Phase
    readonly label: string
  }[] = [
    { value: 'rest', label: restLabel },
    { value: 'moved', label: playLabel },
  ]
  return (
    <div className="flex flex-col gap-3">
      <div className={CONTROLS_CLASS}>
        <RadioRow
          choices={phaseChoices}
          label={groupLabel}
          onChange={(phase) => {
            dispatch({ type: phase === 'moved' ? 'play' : 'rest' })
          }}
          value={state.phase}
        />
        <RadioRow
          choices={SPEED_CHOICES}
          label="Speed"
          onChange={(speed) => {
            dispatch({ type: 'speed', speed })
          }}
          value={state.speed}
        />
        <button
          className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS} group`}
          onClick={() => {
            dispatch({ type: 'play' })
          }}
          type="button"
        >
          <span className="motion-safe:group-active:scale-[0.96] motion-safe:transition-transform motion-safe:duration-150">
            Replay
          </span>
        </button>
      </div>
      <p
        aria-live="polite"
        className="text-sm text-neutral-300 tabular-nums"
        role="status"
      >
        {status}
      </p>
    </div>
  )
}
