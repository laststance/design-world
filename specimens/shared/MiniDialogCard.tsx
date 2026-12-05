import type { ReactElement, ReactNode } from 'react'

import { PINNED_DIALOG_BUTTON_CLASS } from './dialog-class-names.ts'
import type {
  DialogButtonLook,
  DialogButtonTone,
} from './dialog-class-names.ts'

/** What {@link MiniDialogCard} draws. */
interface MiniDialogCardProps {
  /** The dialog's title, as a line of the sample. */
  readonly title: string
  /** The sentences under the title; none for a sample that only shows buttons. */
  readonly body?: string
  /** A line that the dialog shows after a press outside was ignored; none by default. */
  readonly nudge?: string
  /** The buttons of the sample ({@link MiniDialogButton}), stacked as a narrow dialog stacks them. */
  readonly children: ReactNode
}

/**
 * A dialog drawn small and held still, for the key of states: its title, its words and its buttons, on the surface of
 * the real card. It has nothing that takes focus, because the key's samples are hidden from assistive technology.
 *
 * The state keys of the alert dialog and the confirmation dialog draw their samples with it.
 *
 * @param props - The title, the words, the nudge and the buttons.
 * @returns The sample card.
 *
 * @example
 * ```tsx
 * <MiniDialogCard body="214 unsaved words." title="Discard this draft?">
 *   <MiniDialogButton look="rest" tone="quiet">Keep editing</MiniDialogButton>
 * </MiniDialogCard>
 * ```
 */
export function MiniDialogCard({
  title,
  body,
  nudge,
  children,
}: MiniDialogCardProps): ReactElement {
  return (
    <div
      className={`w-full max-w-60 rounded-lg border bg-neutral-900 p-2 text-xs text-neutral-100 [overflow-wrap:anywhere] ${nudge === undefined ? 'border-white/10' : 'border-white/10 ring-2 ring-white/70'}`}
    >
      <p className="font-semibold text-neutral-50">{title}</p>
      {/* A sample that only shows buttons leaves the words out */}
      {body === undefined ? null : (
        <p className="mt-1 text-neutral-300">{body}</p>
      )}
      {/* The line that follows a press outside is drawn only on the sample that shows it */}
      {nudge === undefined ? null : (
        <p className="mt-1 rounded border border-white/20 bg-white/5 px-1.5 py-1">
          {nudge}
        </p>
      )}
      <div className="mt-2 flex flex-col gap-1">{children}</div>
    </div>
  )
}

/** What {@link MiniDialogButton} draws. */
interface MiniDialogButtonProps {
  /** Which kind of button it is: the safe answer, the answer that does the job, or the one that cannot be taken back. */
  readonly tone: DialogButtonTone
  /** The state the pointer, the keyboard or the dialog's work holds it in. */
  readonly look: DialogButtonLook
  /** The button's words. */
  readonly children: ReactNode
}

/**
 * A button of a sample dialog, held in one state by plain classes instead of by the pointer or the keyboard.
 *
 * {@link MiniDialogCard} holds one or two of them in each sample.
 *
 * @param props - The kind, the state and the words.
 * @returns The pinned button, which is a plain `span`.
 *
 * @example
 * ```tsx
 * <MiniDialogButton look="focus" tone="danger">Discard draft</MiniDialogButton>
 * ```
 */
export function MiniDialogButton({
  tone,
  look,
  children,
}: MiniDialogButtonProps): ReactElement {
  return (
    <span
      className={`inline-flex min-h-7 items-center justify-center rounded-md border px-2 py-1 text-center text-xs font-medium ${PINNED_DIALOG_BUTTON_CLASS[tone][look]}`}
    >
      {children}
    </span>
  )
}
