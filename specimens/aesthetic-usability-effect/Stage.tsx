import type { Dispatch, ReactElement, ReactNode } from 'react'

import {
  TASKS,
  buildOfRun,
  runHeading,
  runNumberOf,
  taskText,
} from './aesthetic-usability-model.ts'
import type { RunAction, RunState } from './aesthetic-usability-model.ts'
import { CallbackForm } from './CallbackForm.tsx'
import {
  STAGE_CLASS,
  TASK_CLASS,
  TASK_LINE_CLASS,
  TASK_RESERVED_CLASS,
} from './class-names.ts'
import { Rating } from './Rating.tsx'
import { RunResult } from './RunResult.tsx'
import { Summary } from './Summary.tsx'

/** What {@link Stage} draws and reports. */
interface StageProps {
  /** The state: which phase the specimen is in, and what that phase holds. */
  readonly state: RunState
  /** The reducer's dispatch: the stage reports each change, the send and the rating with the clock's reading. */
  readonly dispatch: Dispatch<RunAction>
  /** The buttons of the run (Start run and Reset): the stage holds them between the brief and what the phase brings. */
  readonly controls: ReactNode
}

/** What {@link PhaseWork} draws and reports. */
interface PhaseWorkProps {
  /** The state: which phase the specimen is in, and what that phase holds. */
  readonly state: RunState
  /** The reducer's dispatch, handed to the parts that report. */
  readonly dispatch: Dispatch<RunAction>
}

/** What {@link RunBrief} draws. */
interface RunBriefProps {
  /** The state: it says which run is next or on. */
  readonly state: RunState
}

/**
 * The heading and the task of the run that is about to start or on, so that the reader reads what to do before the clock
 * starts and sees it again while the form is on show, while the question is asked and while the result is read.
 *
 * {@link Stage} draws it above the buttons in every phase, and it is the same two elements in each, so that what stands
 * above the buttons never changes within a run. The four tasks lie in one box, the one of the run on show read and the
 * three others hidden, so that the box keeps the height of the longest task in a window of any width and the buttons do
 * not move when the run changes (Next run, or Reset after the summary).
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
      <div className={TASK_CLASS}>
        {TASKS.map((task, index) => {
          // The task of the run on show is the one the reader reads; each other task only holds its room
          const isOnShow = index === runIndex
          return (
            <p
              aria-hidden={isOnShow ? undefined : true}
              className={isOnShow ? TASK_LINE_CLASS : TASK_RESERVED_CLASS}
              data-aue-task={isOnShow ? '' : undefined}
              key={task.name}
            >
              Task: {taskText(task)}
            </p>
          )
        })}
      </div>
    </>
  )
}

/**
 * What the phase brings, drawn under the buttons: the hint to start (Ready, Reset), the form of the run's build (Working),
 * the question with five numbers (Rating), the run's own measures (Revealed) or the summary (Finished).
 *
 * {@link Stage} draws it under the controls, so that whatever it adds or takes away lies below the buttons and moves
 * nothing the reader has just pressed.
 *
 * @param props - The state and the reducer's dispatch.
 * @returns The part of the stage for the phase.
 *
 * @example
 * ```tsx
 * <PhaseWork dispatch={dispatch} state={state} />
 * ```
 */
function PhaseWork({ state, dispatch }: PhaseWorkProps): ReactElement {
  // Each phase shows its own screen
  switch (state.phase) {
    case 'ready':
    case 'reset':
      return (
        <p className="text-sm text-neutral-300">
          Press Start run when you have read the task. The clock starts then.
        </p>
      )
    case 'working':
      return (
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
      )
    case 'rating':
      return (
        <Rating
          onRate={(value) => {
            dispatch({ type: 'rate', value })
          }}
        />
      )
    case 'revealed':
      return (
        <RunResult
          onNext={() => {
            dispatch({ type: 'next' })
          }}
          run={state.latest}
        />
      )
    case 'finished':
      return <Summary runs={state.runs} />
  }
}

/**
 * The one place of the page where the run happens, in three parts that never change places: the brief of the run (its
 * heading and its task), the buttons, and what the phase brings. The brief is the same two elements in every phase of a
 * run, so the room above the buttons does not change when a press changes the phase; the form, the question, the result
 * and the summary all come under the buttons, so the button just pressed stays in its window.
 *
 * The specimen draws it between the status panel and the key.
 *
 * @param props - The state, the reducer's dispatch and the buttons.
 * @returns The stage.
 *
 * @example
 * ```tsx
 * <Stage controls={<button type="button">Start run</button>} dispatch={dispatch} state={state} />
 * ```
 */
export function Stage({ state, dispatch, controls }: StageProps): ReactElement {
  return (
    <div className={STAGE_CLASS} data-aue-stage={state.phase}>
      <RunBrief state={state} />
      {controls}
      <PhaseWork dispatch={dispatch} state={state} />
    </div>
  )
}
