import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { CLOSE_ON_LIGHT_CLASS } from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  BADGE_CLASS,
  CAPTION_CLASS,
  CARD_CLASS,
  CLOSE_CORNER_CLASS,
  LOOK,
} from './outlined-class-names.ts'
import { toastWords } from './outlined-model.ts'
import type { ToastKind } from './outlined-model.ts'
import { LIGHT_TEXT_CLASS } from './toast-class-names.ts'
import { ExclamationIcon } from './toast-icons.tsx'
import type { useToastLifetime } from './use-toast-lifetime.ts'

/** What {@link OutlinedToast} draws. */
interface OutlinedToastProps {
  /** The outcome the toast reports. */
  readonly kind: ToastKind
  /** Whether the toast's timer is waiting under the pointer or the focus. */
  readonly isPaused: boolean
  /** Whether messages stay until they are closed. */
  readonly isHeld: boolean
  /** The handlers that hold the timer, from the lifetime hook. */
  readonly holdProps: ReturnType<typeof useToastLifetime>['holdProps']
  /** The words that say when the toast goes. */
  readonly durationWords: string
  /** What the close control does. */
  readonly onClose: () => void
}

/**
 * The mark in the badge for an outcome: a check, a cross or an exclamation, all drawn.
 *
 * @param props - The outcome.
 * @returns The icon.
 */
function BadgeMark({ kind }: { readonly kind: ToastKind }): ReactElement {
  // Each outcome has a mark of its own, so that the badge never rests on colour alone
  if (kind === 'success') {
    return <CheckIcon className="size-5" />
  }
  return kind === 'error' ? (
    <CloseIcon className="size-5" />
  ) : (
    <ExclamationIcon className="size-5" />
  )
}

/**
 * One outlined toast: a white card with a 3 px outline and words in the outcome's colour, a round badge with the
 * outcome's mark half outside its top-left corner, a close control at the top-right and, under the words, a small line
 * that says when the toast goes. The box holds the timer while the pointer is over it or the focus is inside it.
 *
 * The outlined toast specimen draws it inside one of its two live regions.
 *
 * @param props - The outcome, whether it is paused or held, the hold handlers, the line about time and what the close
 * control does.
 * @returns The toast.
 *
 * @example
 * ```tsx
 * <OutlinedToast durationWords="Closes by itself in 6 seconds" holdProps={holdProps} isHeld={false} isPaused={false} kind="success" onClose={close} />
 * ```
 */
export function OutlinedToast({
  kind,
  isPaused,
  isHeld,
  holdProps,
  durationWords,
  onClose,
}: OutlinedToastProps): ReactElement {
  return (
    <div
      className={`${CARD_CLASS} ${LOOK[kind].card}`}
      data-held={isHeld ? '' : undefined}
      data-kind={kind}
      data-paused={isPaused ? '' : undefined}
      {...holdProps}
    >
      <span aria-hidden="true" className={`${BADGE_CLASS} ${LOOK[kind].badge}`}>
        <BadgeMark kind={kind} />
      </span>
      <p className={LIGHT_TEXT_CLASS}>{toastWords(kind)}</p>
      <p aria-hidden="true" className={CAPTION_CLASS}>
        {durationWords}
      </p>
      <Button
        aria-label="Close message"
        className={`${CLOSE_ON_LIGHT_CLASS} ${CLOSE_CORNER_CLASS}`}
        onClick={onClose}
      >
        <CloseIcon className="size-4" />
      </Button>
    </div>
  )
}
