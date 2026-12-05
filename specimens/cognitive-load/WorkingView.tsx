import type { Dispatch, ReactElement } from 'react'

import { FRAME_CLASS, LAYOUT_CLASS, SIDE_COLUMN_CLASS } from './class-names.ts'
import type { CognitiveLoadAction, Run } from './cognitive-load-model.ts'
import { OnScreenNow } from './OnScreenNow.tsx'
import { screenAt } from './parcel-desk.ts'
import type { ActionKey } from './parcel-desk.ts'
import { ScreenView } from './ScreenView.tsx'
import { TaskCard } from './TaskCard.tsx'

/** What {@link WorkingView} draws and what it reports. */
interface WorkingViewProps {
  /** The run in progress. */
  readonly run: Run
  /** The reducer's dispatch: the view reports every press to it, with the time of Place order. */
  readonly dispatch: Dispatch<CognitiveLoadAction>
}

/**
 * Turns the button the reader pressed into the action the reducer takes. Place order carries the clock's reading, which is
 * the one moment the model must be told.
 *
 * @param key - The button.
 * @returns The action.
 */
function actionFor(key: ActionKey): CognitiveLoadAction {
  return key === 'placeOrder'
    ? { type: 'submit', at: performance.now() }
    : { type: key }
}

/**
 * The part of the page the reader works in: the task card and the counts of what is on screen in a column, and the Parcel
 * desk's screen beside it. The screen is keyed by its version and its place, so a new screen starts from a fresh element
 * and takes the focus on its title.
 *
 * The specimen draws it while the phase is Working.
 *
 * @param props - The run and the reducer's dispatch.
 * @returns The working view.
 *
 * @example
 * ```tsx
 * <WorkingView dispatch={dispatch} run={state.run} />
 * ```
 */
export function WorkingView({ run, dispatch }: WorkingViewProps): ReactElement {
  return (
    <div className={LAYOUT_CLASS}>
      <div className={SIDE_COLUMN_CLASS}>
        <TaskCard
          isOpen={run.taskOpen}
          onToggle={() => {
            dispatch({ type: 'toggleTask' })
          }}
        />
        <OnScreenNow run={run} />
      </div>
      <div className={FRAME_CLASS}>
        <ScreenView
          answers={run.answers}
          key={`${run.version}-${run.screenIndex}`}
          onAction={(key) => {
            dispatch(actionFor(key))
          }}
          onAnswer={(change) => {
            dispatch({ type: 'answer', change })
          }}
          screen={screenAt(run.version, run.screenIndex)}
          // A reader who moved with a button is taken to the new screen's title
          takeFocus={run.moves > 0}
        />
      </div>
    </div>
  )
}
