import type { Dispatch, ReactElement } from 'react'

import {
  buildOfRun,
  runHeading,
  runNumberOf,
  taskOfRun,
  taskText,
} from './aesthetic-usability-model.ts'
import type { RunAction, RunState } from './aesthetic-usability-model.ts'
import { CallbackForm } from './CallbackForm.tsx'
import { STAGE_CLASS, TASK_CLASS } from './class-names.ts'
import { Rating } from './Rating.tsx'
import { RunResult } from './RunResult.tsx'
import { Summary } from './Summary.tsx'

/** What {@link Stage} draws and reports. */
interface StageProps {
  /** The state: which phase the specimen is in, and what that phase holds. */
  readonly state: RunState
  /** The reducer's dispatch: the stage reports each change, the send and the rating with the clock's reading. */
  readonly dispatch: Dispatch<RunAction>
}

/** What {@link RunBrief} draws. */
interface RunBriefProps {
  /** The state: it says which run is next or on. */
  readonly state: RunState
}

/**
 * The heading and the task of the run that is about to start or on, so that the reader reads what to do before the clock
 * starts and sees it again while the form is on show.
 *
 * {@link Stage} draws it above the first screen of a run and above the form.
 *
 * @param props - The state.
 * @returns The heading and the task.
 *
 * @example
 * ```tsx
 * <RunBrief state={state} />
 * ```
 */
function RunBrief({ state }: RunBriefProps): ReactElement {
  const runIndex = runNumberOf(state) - 1
  return (
    <>
      <h2 className="text-lg font-semibold text-neutral-50">
        {runHeading(state)}
      </h2>
      <p className={TASK_CLASS} data-aue-task="">
        Task: {taskText(taskOfRun(runIndex))}
      </p>
    </>
  )
}

/**
 * The one place of the page where the run happens. It shows what the phase needs and nothing else: the task and the
 * words to start (Ready, Reset), the task above the form of the run's build (Working), the question with five numbers
 * (Rating), the run's own measures (Revealed) or the summary (Finished).
 *
 * The specimen draws it between the status panel and the buttons.
 *
 * @param props - The state and the reducer's dispatch.
 * @returns The stage for the phase.
 *
 * @example
 * ```tsx
 * <Stage dispatch={dispatch} state={state} />
 * ```
 */
export function Stage({ state, dispatch }: StageProps): ReactElement {
  // Each phase shows its own screen
  switch (state.phase) {
    case 'ready':
    case 'reset':
      return (
        <div className={STAGE_CLASS} data-aue-stage={state.phase}>
          <RunBrief state={state} />
          <p className="text-sm text-neutral-300">
            Press Start run when you have read the task. The clock starts then.
          </p>
        </div>
      )
    case 'working':
      return (
        <div className={STAGE_CLASS} data-aue-stage="working">
          <RunBrief state={state} />
          <CallbackForm
            answers={state.answers}
            build={buildOfRun(runNumberOf(state) - 1)}
            onChange={(change) => {
              dispatch({ type: 'change', ...change })
            }}
            onSend={() => {
              dispatch({ type: 'send', at: performance.now() })
            }}
          />
        </div>
      )
    case 'rating':
      return (
        <div className={STAGE_CLASS} data-aue-stage="rating">
          <Rating
            onRate={(value) => {
              dispatch({ type: 'rate', value })
            }}
          />
        </div>
      )
    case 'revealed':
      return (
        <div className={STAGE_CLASS} data-aue-stage="revealed">
          <RunResult
            onNext={() => {
              dispatch({ type: 'next' })
            }}
            run={state.latest}
          />
        </div>
      )
    case 'finished':
      return (
        <div className={STAGE_CLASS} data-aue-stage="finished">
          <Summary runs={state.runs} />
        </div>
      )
  }
}
