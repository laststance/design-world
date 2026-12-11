import { useEffect, useRef } from 'react'
import type { ReactElement } from 'react'

import { handFocusWherePressed } from '../shared/hand-focus.ts'

import {
  ACTIONS_CLASS,
  ACTION_BUTTON_CLASS,
  BANNER_CLASS,
  FINE_PRINT_CLASS,
  REVIEW_ANSWER_CLASS,
  REVIEW_LIST_CLASS,
  REVIEW_ROW_CLASS,
  REVIEW_TERM_CLASS,
  SCREEN_CLASS,
  SCREEN_TITLE_CLASS,
  STEP_LINE_CLASS,
} from './class-names.ts'
import { FieldView } from './FieldView.tsx'
import { reviewLines } from './parcel-desk.ts'
import type {
  ActionKey,
  AnswerChange,
  Answers,
  Screen,
  ScreenItem,
} from './parcel-desk.ts'

/** What {@link ScreenView} draws and what it reports. */
interface ScreenViewProps {
  /** The screen's data: everything drawn here comes from it. */
  readonly screen: Screen
  /** The reader's answers, which the controls and the review list show. */
  readonly answers: Answers
  /** Whether the title takes the focus when the screen appears: the reader just moved here with a button. */
  readonly takeFocus: boolean
  /** Called with each change the reader makes to an answer. */
  readonly onAnswer: (change: AnswerChange) => void
  /** Called with the button the reader pressed. */
  readonly onAction: (key: ActionKey) => void
}

/** What {@link ItemView} draws. */
interface ItemViewProps {
  /** The item. */
  readonly item: ScreenItem
  /** The reader's answers. */
  readonly answers: Answers
  /** Called with each change the reader makes to an answer. */
  readonly onAnswer: (change: AnswerChange) => void
}

/**
 * Draws one item of a screen.
 *
 * @param props - The item, the answers and the change handler.
 * @returns The item.
 */
function ItemView({ item, answers, onAnswer }: ItemViewProps): ReactElement {
  // Each kind of item is drawn its own way
  switch (item.kind) {
    case 'field':
      return (
        <FieldView answers={answers} field={item.field} onAnswer={onAnswer} />
      )
    case 'banner':
      return <p className={BANNER_CLASS}>{item.text}</p>
    case 'finePrint':
      return <p className={FINE_PRINT_CLASS}>{item.text}</p>
    case 'review':
      return (
        <dl className={REVIEW_LIST_CLASS} data-load-review="">
          {reviewLines(answers).map((line) => (
            <div className={REVIEW_ROW_CLASS} key={line.label}>
              <dt className={REVIEW_TERM_CLASS}>{line.label}</dt>
              <dd className={REVIEW_ANSWER_CLASS}>{line.answer}</dd>
            </div>
          ))}
        </dl>
      )
  }
}

/**
 * Finds a key for an item of a screen: a question by its id, any other item by its kind (a screen holds one of each).
 *
 * @param item - The item.
 * @returns A key that is unique among the items of its screen.
 */
function itemKey(item: ScreenItem): string {
  return item.kind === 'field' ? item.field.id : item.kind
}

/**
 * One screen of the Parcel desk, drawn from its data: the step line, the title, every item and every button. Because the
 * page draws only what the data holds, the count of what is on a screen is the count of what is drawn.
 *
 * The working view draws the screen the run is on. A screen of the staged flow takes the focus on its title when the reader
 * got there with Next, Back or Skip, so that a keyboard reader does not lose their place and a screen reader hears the new
 * screen's name. A button that has nothing to do here (Back on the first screen) is drawn dashed and dim, and it stays in
 * the tab order.
 *
 * @param props - The screen, the answers, whether to take the focus, and the two handlers.
 * @returns The screen, as a form of the Parcel desk.
 *
 * @example
 * ```tsx
 * <ScreenView answers={answers} onAction={onAction} onAnswer={onAnswer} screen={screen} takeFocus={false} />
 * ```
 */
export function ScreenView({
  screen,
  answers,
  takeFocus,
  onAnswer,
  onAction,
}: ScreenViewProps): ReactElement {
  const titleRef = useRef<HTMLHeadingElement>(null)
  // The screen was just reached with a button: put the focus on its title
  useEffect(() => {
    // Hand the focus to the title only when the screen was reached with a button
    if (takeFocus) {
      handFocusWherePressed(titleRef.current)
    }
  }, [takeFocus])
  return (
    <form
      aria-label="Parcel desk"
      className={SCREEN_CLASS}
      data-load-screen=""
      onSubmit={(event) => {
        event.preventDefault()
      }}
    >
      {screen.stepLine === null ? null : (
        <p className={STEP_LINE_CLASS}>{screen.stepLine}</p>
      )}
      <h2 className={SCREEN_TITLE_CLASS} ref={titleRef} tabIndex={-1}>
        {screen.title}
      </h2>
      {screen.items.map((item) => (
        <ItemView
          answers={answers}
          item={item}
          key={itemKey(item)}
          onAnswer={onAnswer}
        />
      ))}
      <div className={ACTIONS_CLASS}>
        {screen.actions.map((action) => (
          <button
            aria-disabled={!action.available}
            className={ACTION_BUTTON_CLASS[action.key]}
            data-load-action={action.key}
            key={action.key}
            onClick={() => {
              onAction(action.key)
            }}
            type="button"
          >
            {action.label}
          </button>
        ))}
      </div>
    </form>
  )
}
