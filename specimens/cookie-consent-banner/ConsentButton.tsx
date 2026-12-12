import type { FocusEvent, ReactElement, ReactNode, Ref } from 'react'

import {
  BUTTON_IDLE_CLASS,
  BUTTON_LABEL_CLASS,
  BUTTON_SHAPE_CLASS,
  PINNED_LABEL_PRESS_CLASS,
  TONES,
} from './button-tones.ts'
import type { ButtonLook, ToneName } from './button-tones.ts'

/** What {@link ConsentButton} draws. */
interface ConsentButtonProps {
  /** Which kind of button it is: its colours and what a hover, a press and the focus change. */
  readonly tone: ToneName
  /** The words on it, which are also its name. */
  readonly children: ReactNode
  /** What a press does; a sample held in a look has none. */
  readonly onClick?: () => void
  /** The look a sample of the state key holds the button in; left out, it is the real button. */
  readonly pinned?: ButtonLook
  /** Whether it is where the stage puts the reader's focus when they enter the specimen. */
  readonly isStart?: boolean
  /** Whether it opens the dialog of choices, which gives the focus back to it when it closes. */
  readonly opensChoices?: boolean
  /** Extra classes that place the button in its row: its width, never its colours. */
  readonly className?: string
  /** Where the real button is kept, for a page that hands the focus to it; a sample has no button to keep. */
  readonly buttonRef?: Ref<HTMLButtonElement>
  /** What the real button does when it takes the focus; nothing by default. */
  readonly onFocus?: (event: FocusEvent<HTMLButtonElement>) => void
  /** Whether the real button has nothing to do now, so that it takes no press and no focus; it is live by default. */
  readonly isIdle?: boolean
}

/**
 * A button of a cookie notice. Every button has one height and one weight of type, so that an answer is told from
 * another by its words and its colour and never by a smaller or a quieter button; a sample for the state key draws the
 * same classes held in one look, as a picture with nothing that takes focus.
 *
 * The notices and their preference layer draw all their buttons with it.
 *
 * @param props - The kind, the words, what a press does and where it stands in its row.
 * @returns A real button, or a `span` of the same look when a look is pinned.
 *
 * @example
 * ```tsx
 * <ConsentButton onClick={() => dispatch({ type: 'reject' })} tone="ghost">Reject</ConsentButton>
 * ```
 */
export function ConsentButton({
  tone,
  children,
  onClick,
  pinned,
  isStart = false,
  className = '',
  buttonRef,
  onFocus,
  opensChoices = false,
  isIdle = false,
}: ConsentButtonProps): ReactElement {
  // A sample is a picture of one look: no selector waits for the pointer, and nothing takes focus
  if (pinned !== undefined) {
    return (
      <span
        className={`${BUTTON_SHAPE_CLASS} ${TONES[tone].pinned[pinned]} ${className}`}
      >
        <span className={pinned === 'press' ? PINNED_LABEL_PRESS_CLASS : ''}>
          {children}
        </span>
      </span>
    )
  }
  return (
    <button
      className={`${BUTTON_SHAPE_CLASS} ${TONES[tone].real} ${BUTTON_IDLE_CLASS} ${className}`}
      data-opens-choices={opensChoices ? '' : undefined}
      data-specimen-start={isStart ? '' : undefined}
      disabled={isIdle}
      onClick={onClick}
      onFocus={onFocus}
      ref={buttonRef}
      type="button"
    >
      <span className={BUTTON_LABEL_CLASS}>{children}</span>
    </button>
  )
}
