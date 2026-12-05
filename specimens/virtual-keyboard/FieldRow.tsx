import type { ChangeEvent, ReactElement } from 'react'

import {
  ATTRIBUTE_CODE_CLASS,
  ATTRIBUTE_LINE_CLASS,
  FIELD_CLASS,
  FIELD_LABEL_CLASS,
} from './class-names.ts'
import type { Field } from './keyboard-layouts.ts'

/** What {@link FieldRow} needs. */
interface FieldRowProps {
  /** The field to draw. */
  readonly field: Field
  /** The field's text. */
  readonly value: string
  /** Whether the keyboard is raised for this field: its edge is brighter. */
  readonly isRaised: boolean
  /** Whether the field is where the stage puts the reader's focus when it lets them in. */
  readonly isStart: boolean
  /** Called when the field takes the focus or is clicked: the keyboard is raised for it. */
  readonly onRaise: () => void
  /** Called with the field's new text when the reader types in it with a physical keyboard or pastes. */
  readonly onChangeText: (value: string) => void
  /** Hands the page the real field's element, so that the on-screen keys can read its caret and move it. */
  readonly register: (
    element: HTMLInputElement | HTMLTextAreaElement | null,
  ) => void
}

/**
 * One field of the card: its label, the real input (or textarea) and a line that shows the two attributes it carries,
 * `inputmode` and `enterkeyhint`. Those two are what the device reads to choose its keyboard; the line is there so that
 * a reader can see the cause of the keys beside the keys.
 *
 * The specimen draws one for each field of the card.
 *
 * @param props - The field, its text, whether the keyboard is raised for it, whether it is the start control and the handlers.
 * @returns The field's block.
 *
 * @example
 * ```tsx
 * <FieldRow field={FIELDS[1]} isRaised={false} isStart onChangeText={setEmail} onRaise={raise} register={keep} value="" />
 * ```
 */
export function FieldRow({
  field,
  value,
  isRaised,
  isStart,
  onRaise,
  onChangeText,
  register,
}: FieldRowProps): ReactElement {
  const hintId = `${field.id}-attributes`
  // The attributes every kind of field shares; a value is typed in the browser's own way too
  const shared = {
    'aria-describedby': hintId,
    autoComplete: 'off',
    className: FIELD_CLASS,
    'data-raised': isRaised ? '' : undefined,
    'data-specimen-start': isStart ? '' : undefined,
    enterKeyHint: field.enterKeyHint,
    id: field.id,
    inputMode: field.inputMode,
    maxLength: field.maxLength ?? undefined,
    onClick: onRaise,
    onFocus: onRaise,
    placeholder: field.placeholder,
    spellCheck: false,
    value,
  }
  return (
    <div className="grid gap-1">
      <label className={FIELD_LABEL_CLASS} htmlFor={field.id}>
        {field.label}
      </label>
      {field.isMultiline ? (
        <textarea
          {...shared}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
            onChangeText(event.currentTarget.value)
          }}
          ref={register}
          rows={3}
        />
      ) : (
        <input
          {...shared}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            onChangeText(event.currentTarget.value)
          }}
          ref={register}
          type={field.inputType}
        />
      )}
      <p className={ATTRIBUTE_LINE_CLASS} id={hintId}>
        <code className={ATTRIBUTE_CODE_CLASS}>
          inputmode=&quot;{field.inputMode}&quot;
        </code>{' '}
        <code className={ATTRIBUTE_CODE_CLASS}>
          enterkeyhint=&quot;{field.enterKeyHint}&quot;
        </code>
      </p>
    </div>
  )
}
