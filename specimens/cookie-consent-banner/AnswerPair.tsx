import type { Dispatch, ReactElement } from 'react'

import type { ToneName } from './button-tones.ts'
import { BUTTON_ROW_CLASS, SHARE_ROW_CLASS } from './class-names.ts'
import type { ConsentAction } from './consent-model.ts'
import { ConsentButton } from './ConsentButton.tsx'

/** The words and the kind of one button of the pair. */
interface AnswerLook {
  /** The words on the button, which are also its name. */
  readonly label: string
  /** The kind of button it is: its colours and what a hover, a press and the focus change. */
  readonly tone: ToneName
}

/** What {@link AnswerPair} draws. */
interface AnswerPairProps {
  /** Sends the answer the reader gives to the notice's reducer. */
  readonly dispatch: Dispatch<ConsentAction>
  /** The button that allows every optional purpose. */
  readonly accept: AnswerLook
  /** The button that allows none. */
  readonly reject: AnswerLook
  /** Which of the two stands first, in the order of reading and of the Tab key. */
  readonly first: 'accept' | 'reject'
  /** Whether the first button is where the stage puts the reader's focus when they enter the specimen. */
  readonly isStart?: boolean
  /** Extra classes that place the row: its margin or how it is justified, never the buttons' own looks. */
  readonly className?: string
}

/**
 * The two answers of a notice, side by side at one size: a button that accepts and a button that refuses, each with its
 * own words, in the order the variant chooses. The row stacks on a phone and stands in one line from 640px, and each
 * button takes an equal share of it, so that neither answer is the smaller one.
 *
 * The corner card, the illustrated card, the modal and the preference layer's bulk buttons draw it.
 *
 * @param props - The dispatcher, the two buttons, which stands first and where the row sits.
 * @returns The row of two buttons.
 *
 * @example
 * ```tsx
 * <AnswerPair accept={{ label: 'Accept', tone: 'sky' }} dispatch={dispatch} first="accept" reject={{ label: 'Reject', tone: 'ghost' }} />
 * ```
 */
export function AnswerPair({
  dispatch,
  accept,
  reject,
  first,
  isStart = false,
  className = '',
}: AnswerPairProps): ReactElement {
  const acceptButton = (
    <ConsentButton
      className={SHARE_ROW_CLASS}
      isStart={isStart && first === 'accept'}
      onClick={() => {
        dispatch({ type: 'accept' })
      }}
      tone={accept.tone}
    >
      {accept.label}
    </ConsentButton>
  )
  const rejectButton = (
    <ConsentButton
      className={SHARE_ROW_CLASS}
      isStart={isStart && first === 'reject'}
      onClick={() => {
        dispatch({ type: 'reject' })
      }}
      tone={reject.tone}
    >
      {reject.label}
    </ConsentButton>
  )
  return (
    <div className={`${BUTTON_ROW_CLASS} ${className}`}>
      {first === 'accept' ? acceptButton : rejectButton}
      {first === 'accept' ? rejectButton : acceptButton}
    </div>
  )
}
