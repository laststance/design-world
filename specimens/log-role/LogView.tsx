import type { ReactElement, RefObject, UIEvent } from 'react'

import {
  EMPTY_NOTE_CLASS,
  JUMP_ROW_CLASS,
  CONTROL_BUTTON_CLASS,
  LINE_CLASS,
  LINE_NUMBER_CLASS,
  LOG_BOX_CLASS,
  LOG_CLASS,
  NEW_TAG_CLASS,
} from './class-names.ts'
import { LOG_NAME, isAtBottom } from './log-model.ts'
import type { LogAction, LogReport, LogState } from './log-model.ts'

/** What {@link LogView} draws and reports to. */
interface LogViewProps {
  /** The log's state. */
  readonly state: LogState
  /** What the page holds about the container: the role it carries. */
  readonly report: LogReport
  /** Where the log's element is kept, so that the page can keep it scrolled to the newest line. */
  readonly logRef: RefObject<HTMLDivElement | null>
  /** Sends what happened to the reducer. */
  readonly dispatch: (action: LogAction) => void
}

/**
 * The log: a labelled box of lines that scrolls and takes the focus, with the role the state says (the log role, which is
 * a live region, or a plain group, which is not). Lines the last press added are marked by a bar and a word as well as by
 * colour. While the reader has scrolled up, a button under the box says how many lines arrived and jumps to the newest.
 *
 * The specimen draws it under the buttons.
 *
 * @param props - The state, the report, the ref and the dispatcher.
 * @returns The log and the row under it.
 *
 * @example
 * ```tsx
 * <LogView dispatch={dispatch} logRef={logRef} report={reportOf(state)} state={state} />
 * ```
 */
export function LogView({
  state,
  report,
  logRef,
  dispatch,
}: LogViewProps): ReactElement {
  const newIds = new Set(state.latest.map((line) => line.id))
  return (
    <div>
      <div className={LOG_BOX_CLASS}>
        <div
          aria-label={LOG_NAME}
          className={LOG_CLASS}
          onScroll={(event: UIEvent<HTMLDivElement>) => {
            dispatch({
              type: 'scrolled',
              isAtBottom: isAtBottom(event.currentTarget),
            })
          }}
          ref={logRef}
          role={report.role}
          tabIndex={0}
        >
          {state.lines.map((line) => (
            <p
              className={LINE_CLASS}
              data-new={newIds.has(line.id) || undefined}
              key={line.id}
            >
              <span aria-hidden="true" className={LINE_NUMBER_CLASS}>
                {line.id}
              </span>
              <span>{line.text}</span>
              {newIds.has(line.id) ? (
                <span aria-hidden="true" className={NEW_TAG_CLASS}>
                  new
                </span>
              ) : null}
            </p>
          ))}
        </div>
        {state.lines.length === 0 ? (
          <p aria-hidden="true" className={EMPTY_NOTE_CLASS}>
            No lines yet. Add one with the buttons above.
          </p>
        ) : null}
      </div>
      <div className={JUMP_ROW_CLASS}>
        {state.isFollowing || state.lines.length === 0 ? (
          <p className="text-sm text-neutral-300">
            The view follows the newest line. Add a few bursts, then scroll the
            log up to pause it.
          </p>
        ) : (
          <>
            <button
              className={CONTROL_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'jump' })
              }}
              type="button"
            >
              Jump to the newest line
            </button>
            <p className="text-sm text-neutral-200">
              {state.unseen} new {state.unseen === 1 ? 'line' : 'lines'} below
            </p>
          </>
        )}
      </div>
    </div>
  )
}
