import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import { CONTROLS_CLASS, CONTROL_BUTTON_CLASS } from './class-names.ts'
import {
  BURST_SIZE,
  initialLogState,
  logReducer,
  phaseOf,
  reportOf,
} from './log-model.ts'
import type { LogMode } from './log-model.ts'
import { ReportPanel, StatusPanel } from './LogPanels.tsx'
import { LogView } from './LogView.tsx'
import { StateKey } from './StateKey.tsx'

/** The two ways the container can be marked, as the radio row offers them. */
const MODE_CHOICES: readonly {
  readonly value: LogMode
  readonly label: string
}[] = [
  { value: 'log', label: 'role="log"' },
  { value: 'plain', label: 'Plain container' },
]

/**
 * Log role: a made-up packing run that writes lines at the end of a box with the `log` role, which is a polite live
 * region. Buttons add a line, add a burst of five and clear the log; a switch makes the same box a plain container with no
 * live region. A strip names what a screen reader would say in each case: only the new lines, in order, and nothing at all
 * from the plain container. Scrolling up stops the view from following the newest line, and a button jumps back. A key under
 * the report names the five states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `log-role--output`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the log, its report and its key.
 *
 * @example
 * ```tsx
 * <Log />
 * ```
 */
export default function Log(): ReactElement {
  const [state, dispatch] = useReducer(logReducer, undefined, initialLogState)
  const logRef = useRef<HTMLDivElement>(null)
  const report = reportOf(state)

  // A view that follows keeps the newest line in sight; a view the reader scrolled up stays where it is
  useEffect(() => {
    const box = logRef.current
    // Only a view that follows moves to the end
    if (state.isFollowing && box !== null) {
      box.scrollTop = box.scrollHeight
    }
  }, [state.isFollowing, state.lines])

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Log role</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            New lines go to the end of the log, and a screen reader is told
            about them. Add a line, then switch the container to a plain one.
          </p>
        </header>
        <StatusPanel message={state.message} phase={phaseOf(state)} />
        <RadioRow
          choices={MODE_CHOICES}
          label="The container is"
          onChange={(mode) => {
            dispatch({ type: 'mode', mode })
          }}
          value={state.mode}
        />
        <div className={CONTROLS_CLASS}>
          <button
            className={CONTROL_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'append', count: 1 })
            }}
            type="button"
          >
            Add a line
          </button>
          <button
            className={CONTROL_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'append', count: BURST_SIZE })
            }}
            type="button"
          >
            Add {BURST_SIZE} lines
          </button>
          <button
            className={CONTROL_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'clear' })
            }}
            type="button"
          >
            Clear
          </button>
        </div>
        <LogView
          dispatch={dispatch}
          logRef={logRef}
          report={report}
          state={state}
        />
        <ReportPanel report={report} />
        <StateKey />
      </div>
    </AppScreen>
  )
}
