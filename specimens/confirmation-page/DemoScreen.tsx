import type { ReactElement } from 'react'

import {
  ANSWER_DOT_CLASS,
  ANSWER_LINE_CLASS,
  APPROVAL_BAR_CLASS,
  ASK_BOX_CLASS,
  ASK_LABEL_CLASS,
  BAR_DOT_CLASS,
  BAR_TITLE_CLASS,
  BODY_CLASS,
  CARET_CLASS,
  DIFF_ADDED_CLASS,
  DIFF_LINE_CLASS,
  DIFF_REMOVED_CLASS,
  DRAWN_APPLY_CLASS,
  DRAWN_APPLY_PRESSED_CLASS,
  DRAWN_SKIP_CLASS,
  TITLE_BAR_CLASS,
  WINDOW_CLASS,
} from './demo-class-names.ts'
import { answerLinesOf, typedTextOf } from './demo-model.ts'
import type { DemoState } from './demo-model.ts'

/**
 * The window of the demo, drawn for the scene and the step the state holds: the request being typed, the agent's lines
 * as they come, or the change with its approval bar. It is a picture of a made-up app, so everything in it is
 * decoration; the caption beside it says what the demo is.
 *
 * The demo specimen draws it inside its figure, hidden from assistive technology.
 *
 * @param props - The demo's state.
 * @returns The window.
 *
 * @example
 * ```tsx
 * <DemoScreen state={initialDemoState(false)} />
 * ```
 */
export function DemoScreen({
  state,
}: {
  readonly state: DemoState
}): ReactElement {
  return (
    <div className={WINDOW_CLASS}>
      <div className={TITLE_BAR_CLASS}>
        <span className={BAR_DOT_CLASS} />
        <span className={BAR_DOT_CLASS} />
        <span className={BAR_DOT_CLASS} />
        <span className={BAR_TITLE_CLASS}>Stoatwhorl, upload-sync</span>
      </div>
      <div className={BODY_CLASS}>
        {/* The first scene shows the request; the others show what follows it */}
        {state.sceneIndex === 0 ? (
          <div className={ASK_BOX_CLASS}>
            <p className={ASK_LABEL_CLASS}>Ask Stoatwhorl</p>
            <p>
              {typedTextOf(state)}
              <span className={CARET_CLASS} />
            </p>
          </div>
        ) : null}
        {/* The second scene shows the lines of the answer; the third keeps them above the change */}
        {state.sceneIndex === 1 ? (
          <ul className="flex flex-col gap-1">
            {answerLinesOf(state).map((line) => (
              <li className={ANSWER_LINE_CLASS} key={line}>
                <span className={ANSWER_DOT_CLASS} />
                {line}
              </li>
            ))}
          </ul>
        ) : null}
        {/* The last scene shows the change and the bar that waits for an answer */}
        {state.sceneIndex === 2 ? (
          <>
            <div className="flex flex-col gap-0.5">
              <p className={`${DIFF_LINE_CLASS} ${DIFF_REMOVED_CLASS}`}>
                <span>-</span>
                <span>await upload(file)</span>
              </p>
              <p className={`${DIFF_LINE_CLASS} ${DIFF_ADDED_CLASS}`}>
                <span>+</span>
                <span>await retry(upload, 3)</span>
              </p>
              <p className={`${DIFF_LINE_CLASS} ${DIFF_ADDED_CLASS}`}>
                <span>+</span>
                <span>note('upload retried')</span>
              </p>
            </div>
            <div className={APPROVAL_BAR_CLASS}>
              <span className={DRAWN_SKIP_CLASS}>Skip</span>
              <span
                className={`${DRAWN_APPLY_CLASS} ${state.step >= 1 ? DRAWN_APPLY_PRESSED_CLASS : ''}`}
              >
                Apply
              </span>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
