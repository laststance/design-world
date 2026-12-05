import type { ReactElement } from 'react'

import {
  RUN_COUNT,
  describeSlip,
  feltLine,
  formatSeconds,
  formatSlips,
  nextButtonLabel,
  taskText,
} from './aesthetic-usability-model.ts'
import type { Run } from './aesthetic-usability-model.ts'
import {
  NEXT_RUN_CLASS,
  RESULT_LIST_CLASS,
  RESULT_TERM_CLASS,
  RESULT_VALUE_CLASS,
  SLIP_LIST_CLASS,
} from './class-names.ts'

/** What {@link RunResult} draws and reports. */
interface RunResultProps {
  /** The run that was just rated. */
  readonly run: Run
  /** Called when the reader leaves the result: for the next run, or for the summary after the last one. */
  readonly onNext: () => void
}

/**
 * What happened in the run that was just rated, side by side with what the reader said: the time from Start run to Send
 * request, the slips in words (the fields that did not match the task, each with what the reader put and what the task
 * said), and the rating. The task is repeated so that a slip can be read against it.
 *
 * The stage draws it in the Revealed phase, which only a rated run can reach.
 *
 * @param props - The rated run and the handler for the button that leaves it.
 * @returns The result and its button.
 *
 * @example
 * ```tsx
 * <RunResult onNext={() => dispatch({ type: 'next' })} run={state.latest} />
 * ```
 */
export function RunResult({ run, onNext }: RunResultProps): ReactElement {
  return (
    <section
      aria-labelledby="aue-result-heading"
      className="flex min-w-0 flex-col gap-4"
      data-aue-result=""
    >
      <h2
        className="text-lg font-semibold text-neutral-50"
        id="aue-result-heading"
      >
        Run {run.number} of {RUN_COUNT}: what happened
      </h2>
      <p className="text-sm text-neutral-300">
        The task was: {taskText(run.task)}
      </p>
      <dl className={RESULT_LIST_CLASS}>
        <dt className={RESULT_TERM_CLASS}>Time</dt>
        <dd className={RESULT_VALUE_CLASS} data-aue-time="">
          {formatSeconds(run.timeMs)}
        </dd>
        <dt className={RESULT_TERM_CLASS}>Slips</dt>
        <dd className={RESULT_VALUE_CLASS} data-aue-slips="">
          {formatSlips(run.slips.length)}
          {run.slips.length === 0 ? (
            <span className="block text-neutral-300">
              Every field matched the task.
            </span>
          ) : (
            <ul className={SLIP_LIST_CLASS}>
              {run.slips.map((field) => (
                <li key={field}>
                  {describeSlip(run.task, run.answers, field)}
                </li>
              ))}
            </ul>
          )}
        </dd>
        <dt className={RESULT_TERM_CLASS}>Felt</dt>
        <dd className={RESULT_VALUE_CLASS} data-aue-felt="">
          {feltLine(run)}
        </dd>
      </dl>
      <button
        className={NEXT_RUN_CLASS}
        data-focus-target="next-run"
        onClick={onNext}
        type="button"
      >
        {nextButtonLabel(run)}
      </button>
    </section>
  )
}
