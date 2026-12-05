import { useId, useRef, useState } from 'react'
import type { FormEvent, ReactElement } from 'react'

import {
  KEEPSAKE_FIELD_CLASS,
  KEEPSAKE_FORM_CLASS,
  KEEPSAKE_LABEL_CLASS,
  KEEPSAKE_NOTE_CLASS,
  KEEPSAKE_SUBMIT_CLASS,
} from './keepsake-class-names.ts'
import { replyStatusOf } from './keepsake-model.ts'
import type { ReplyStatus } from './keepsake-model.ts'

/**
 * The reply form that stands beside the card: one name field and one button. It does not move while the card leans: that
 * is what it is for, to show that only the card turns. A reply with no name is refused and the field takes the focus;
 * a reply with a name is noted in the sentence under the button. Nothing is sent.
 *
 * The keepsake specimen draws it beside the card.
 *
 * @returns The form.
 *
 * @example
 * ```tsx
 * <ReplyForm />
 * ```
 */
export function ReplyForm(): ReactElement {
  const fieldId = useId()
  const noteId = useId()
  const field = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  // What the last press found: nothing before the first press
  const [status, setStatus] = useState<ReplyStatus | null>(null)

  /**
   * Judges the name and says what happened.
   *
   * @param event - The form's submit event.
   */
  function send(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const nextStatus = replyStatusOf(name)
    setStatus(nextStatus)
    // A refused reply puts the keyboard back on the field that needs the name
    if (!nextStatus.isValid) {
      field.current?.focus()
    }
  }

  return (
    <form
      aria-label="Reply to the invitation"
      className={KEEPSAKE_FORM_CLASS}
      noValidate
      onSubmit={send}
    >
      <h2 className="text-lg font-semibold text-neutral-50">Will you come?</h2>
      <div className="flex flex-col gap-2">
        <label className={KEEPSAKE_LABEL_CLASS} htmlFor={fieldId}>
          Your name
        </label>
        <input
          aria-describedby={noteId}
          aria-invalid={status !== null && !status.isValid}
          autoComplete="off"
          className={KEEPSAKE_FIELD_CLASS}
          id={fieldId}
          onChange={(event) => {
            setName(event.target.value)
          }}
          ref={field}
          type="text"
          value={name}
        />
      </div>
      <button className={KEEPSAKE_SUBMIT_CLASS} type="submit">
        <span>Send reply</span>
      </button>
      <p className={KEEPSAKE_NOTE_CLASS} id={noteId} role="status">
        {status === null ? '' : status.message}
      </p>
    </form>
  )
}
