import { useId } from 'react'
import type { ChangeEventHandler, ReactElement, ReactNode } from 'react'

import {
  CHECK_MARK_CLASS,
  CHOICE_ROW_CLASS,
  FIELDSET_CLASS,
  FIELD_BOX_CLASS,
  FIELD_LABEL_CLASS,
  HELP_CLASS,
  LEGEND_CLASS,
  NATIVE_INPUT_CLASS,
  OPTION_DETAIL_CLASS,
  OPTION_NAME_CLASS,
  OPTION_TEXT_CLASS,
  RADIO_MARK_CLASS,
  TEXT_AREA_CLASS,
  TEXT_INPUT_CLASS,
} from './class-names.ts'
import type { AnswerChange, Answers, Field, Option } from './parcel-desk.ts'

/** What {@link FieldView} draws and what it reports. */
interface FieldViewProps {
  /** The question. */
  readonly field: Field
  /** The reader's answers, which the controls show. */
  readonly answers: Answers
  /** Called with each change the reader makes. */
  readonly onAnswer: (change: AnswerChange) => void
}

/** What {@link ChoiceRow} draws. */
interface ChoiceRowProps {
  /** A radio button or a check box. */
  readonly type: 'radio' | 'checkbox'
  /** The group's name, which makes the radio buttons of a group one group. */
  readonly name: string
  /** The option. */
  readonly option: Option
  /** Whether it is chosen or ticked. */
  readonly checked: boolean
  /** Called when the reader changes it. */
  readonly onChange: ChangeEventHandler<HTMLInputElement>
}

/**
 * One option as a row: the real input fills the row, so that the whole row, 44 px tall at least, is the target; the drawn
 * circle or box and the option's words stand over it. The row shows the focus ring when the input has the keyboard.
 *
 * @param props - The kind of control, the group's name, the option, whether it is on and the change handler.
 * @returns The row.
 */
function ChoiceRow({
  type,
  name,
  option,
  checked,
  onChange,
}: ChoiceRowProps): ReactElement {
  return (
    <label className={CHOICE_ROW_CLASS}>
      <input
        checked={checked}
        className={NATIVE_INPUT_CLASS}
        name={name}
        onChange={onChange}
        type={type}
        value={option.id}
      />
      <span
        aria-hidden="true"
        className={type === 'radio' ? RADIO_MARK_CLASS : CHECK_MARK_CLASS}
      />
      <span className={OPTION_TEXT_CLASS}>
        <span className={OPTION_NAME_CLASS}>{option.label}</span>
        {option.detail === null ? null : (
          <span className={OPTION_DETAIL_CLASS}>{option.detail}</span>
        )}
      </span>
    </label>
  )
}

/** What {@link GroupShell} draws. */
interface GroupShellProps {
  /** The legend. */
  readonly label: string
  /** The small words that help with the question, or `null`. */
  readonly help: string | null
  /** The rows of the group. */
  readonly children: ReactNode
}

/**
 * The fieldset and legend of a group of options, with the help linked to the group so that a screen reader says it.
 *
 * @param props - The legend, the help and the rows.
 * @returns The fieldset.
 */
function GroupShell({ label, help, children }: GroupShellProps): ReactElement {
  const helpId = useId()
  return (
    <fieldset
      aria-describedby={help === null ? undefined : helpId}
      className={FIELDSET_CLASS}
    >
      <legend className={LEGEND_CLASS}>{label}</legend>
      {help === null ? null : (
        <p className={HELP_CLASS} id={helpId}>
          {help}
        </p>
      )}
      {children}
    </fieldset>
  )
}

/** What {@link TextField} draws. */
interface TextFieldProps {
  /** The label. */
  readonly label: string
  /** The small words that help, or `null`. */
  readonly help: string | null
  /** What is typed. */
  readonly value: string
  /** Whether the field has several lines. */
  readonly isLong: boolean
  /** Called with the text each time the reader types. */
  readonly onChange: (text: string) => void
}

/**
 * A text field with its label above it and its help linked to it.
 *
 * @param props - The label, the help, the text, whether it is long and the change handler.
 * @returns The field.
 */
function TextField({
  label,
  help,
  value,
  isLong,
  onChange,
}: TextFieldProps): ReactElement {
  const inputId = useId()
  const helpId = useId()
  const describedBy = help === null ? undefined : helpId
  return (
    <div className={FIELD_BOX_CLASS}>
      <label className={FIELD_LABEL_CLASS} htmlFor={inputId}>
        {label}
      </label>
      {help === null ? null : (
        <p className={HELP_CLASS} id={helpId}>
          {help}
        </p>
      )}
      {isLong ? (
        <textarea
          aria-describedby={describedBy}
          className={TEXT_AREA_CLASS}
          id={inputId}
          onChange={(event) => {
            onChange(event.currentTarget.value)
          }}
          value={value}
        />
      ) : (
        <input
          aria-describedby={describedBy}
          className={TEXT_INPUT_CLASS}
          id={inputId}
          onChange={(event) => {
            onChange(event.currentTarget.value)
          }}
          type="text"
          value={value}
        />
      )}
    </div>
  )
}

/**
 * Draws one question of the Parcel desk from its data: a group of radio buttons, a group of check boxes, one check box, or
 * a text field. Every control is a real input with a label, in a row of 44 px at least.
 *
 * {@link ScreenView} calls it for each question item of a screen; it holds no state, since the answers live in the reducer.
 *
 * @param props - The question, the answers and the change handler.
 * @returns The question's controls.
 *
 * @example
 * ```tsx
 * <FieldView answers={answers} field={field} onAnswer={onAnswer} />
 * ```
 */
export function FieldView({
  field,
  answers,
  onAnswer,
}: FieldViewProps): ReactElement {
  // Each kind of field is drawn as its own control
  switch (field.kind) {
    case 'single':
      return (
        <GroupShell help={field.help} label={field.label}>
          {field.options.map((option) => (
            <ChoiceRow
              checked={answers[field.id] === option.id}
              key={option.id}
              name={field.id}
              onChange={() => {
                onAnswer({ field: field.id, value: option.id })
              }}
              option={option}
              type="radio"
            />
          ))}
        </GroupShell>
      )
    case 'multiple':
      return (
        <GroupShell help={field.help} label={field.label}>
          {field.options.map((option) => (
            <ChoiceRow
              checked={answers[field.id].includes(option.id)}
              key={option.id}
              name={field.id}
              onChange={(event) => {
                onAnswer({
                  field: field.id,
                  option: option.id,
                  value: event.currentTarget.checked,
                })
              }}
              option={option}
              type="checkbox"
            />
          ))}
        </GroupShell>
      )
    case 'toggle':
      return (
        <div className={FIELD_BOX_CLASS}>
          <ChoiceRow
            checked={answers[field.id]}
            name={field.id}
            onChange={(event) => {
              onAnswer({ field: field.id, value: event.currentTarget.checked })
            }}
            option={{ id: field.id, label: field.label, detail: null }}
            type="checkbox"
          />
        </div>
      )
    case 'text':
    case 'longText':
      return (
        <TextField
          help={field.help}
          isLong={field.kind === 'longText'}
          label={field.label}
          onChange={(text) => {
            onAnswer({ field: field.id, value: text })
          }}
          value={answers[field.id]}
        />
      )
  }
}
