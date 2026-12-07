import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { CLOSE_ON_LIGHT_CLASS } from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  CARD_CLASS,
  CLOSE_CORNER_CLASS,
  FOLLOW_UP_CLASS,
  FOLLOW_UP_WORDS_CLASS,
  FOLLOW_UPS_CLASS,
  MARK_CLASS,
  MESSAGE_CLASS,
  MESSAGE_ROW_CLASS,
  SEPARATOR_CLASS,
} from './undo-class-names.ts'
import { undoToastWords } from './undo-model.ts'
import type { UndoToast } from './undo-model.ts'
import type { ToastPhase } from './use-toast-layers.ts'
import type { useToastLifetime } from './use-toast-lifetime.ts'

/** What {@link UndoToastCard} draws. */
interface UndoToastCardProps {
  /** The toast on screen. */
  readonly toast: UndoToast
  /** Whether the toast is coming in, standing in its place or going out; one that goes is out of reach. */
  readonly phase: ToastPhase
  /** Whether the toast's timer is waiting under the pointer or the focus. */
  readonly isPaused: boolean
  /** The handlers that hold the timer, from the lifetime hook. */
  readonly holdProps: ReturnType<typeof useToastLifetime>['holdProps']
  /** What the first follow-up does: go to where the workspace went. */
  readonly onGoToTrash: () => void
  /** What the second follow-up does: bring the workspace back. */
  readonly onRestore: () => void
  /** What the close control does. */
  readonly onClose: () => void
}

/**
 * The undo toast: a white card with a green disc and a bold message, the close control at the top-right, and, for a move,
 * a row of its own under the message with two follow-ups that are buttons (one goes to where the workspace went, one
 * brings it back). The toast of a restore only says so. The box holds the timer while the pointer is over it or the focus
 * is inside it. A toast that is going out is `inert` and hidden from assistive technology from its first frame, holds no
 * timer and draws over the toast that replaces it.
 *
 * The undo toast specimen draws it inside its live region.
 *
 * @param props - The toast, where it is in its life, whether it is paused, the hold handlers and what each control does.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <UndoToastCard holdProps={holdProps} isPaused={false} onClose={close} onGoToTrash={go} onRestore={restore} phase="shown" toast={toast} />
 * ```
 */
export function UndoToastCard({
  toast,
  phase,
  isPaused,
  holdProps,
  onGoToTrash,
  onRestore,
  onClose,
}: UndoToastCardProps): ReactElement {
  const isLeaving = phase === 'leaving'
  return (
    <div
      aria-hidden={isLeaving ? true : undefined}
      className={CARD_CLASS}
      data-kind={toast.kind}
      data-paused={isPaused ? '' : undefined}
      data-phase={phase}
      inert={isLeaving}
      // A toast that is going out holds no timer
      {...(isLeaving ? {} : holdProps)}
    >
      <div className={MESSAGE_ROW_CLASS}>
        <span aria-hidden="true" className={MARK_CLASS}>
          <CheckIcon className="size-4" />
        </span>
        <p className={MESSAGE_CLASS}>{undoToastWords(toast)}</p>
      </div>
      {/* Only a move has somewhere to go and something to undo */}
      {toast.kind === 'moved' ? (
        <div className={FOLLOW_UPS_CLASS}>
          <Button
            className={FOLLOW_UP_CLASS}
            data-scrolls-by-design="Go to trash puts the focus on the trash's heading, which scrolls the app to it"
            onClick={onGoToTrash}
          >
            <span className={FOLLOW_UP_WORDS_CLASS}>Go to trash</span>
          </Button>
          <span aria-hidden="true" className={SEPARATOR_CLASS} />
          <Button className={FOLLOW_UP_CLASS} onClick={onRestore}>
            <span className={FOLLOW_UP_WORDS_CLASS}>Restore</span>
          </Button>
        </div>
      ) : null}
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
