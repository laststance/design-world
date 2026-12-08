import type {
  ChangeEvent,
  HTMLAttributes,
  ReactElement,
  ReactNode,
  Ref,
} from 'react'

import { COUNTRIES } from './autofill-model.ts'
import type { FieldId, FieldSpec, FieldState } from './autofill-model.ts'
import {
  ERROR_CLASS,
  FIELD_ROW_CLASS,
  INPUT_CLASS,
  SELECT_CLASS,
  LABEL_CLASS,
  LABEL_LINE_CLASS,
  NOTE_CLASS,
  TOKEN_CLASS,
} from './class-names.ts'

/**
 * Makes the id of a field's control, which its label points at and which the page finds the control by.
 *
 * {@link FieldRow} sets it on the control, and the specimen reads it to put the focus back on the Given name field.
 *
 * @param id - The field's id.
 * @returns The DOM id of the control.
 *
 * @example
 * ```ts
 * controlIdOf('email') // => 'field-email'
 * ```
 */
function controlIdOf(id: FieldId): string {
  return `field-${id}`
}

/** What {@link FieldRow} draws. */
interface FieldRowProps {
  /** The field's label, control kind and saved value. */
  readonly spec: FieldSpec
  /** What the field holds and where it came from. */
  readonly field: FieldState
  /** The sentence that says what is wrong, or `undefined` for a field with no error. */
  readonly error: string | undefined
  /** Whether the field takes no value. */
  readonly isDisabled: boolean
  /** Called with the field's id and its new value on each change. */
  readonly onChange: (id: FieldId, value: string) => void
  /** The ref of a one-line control, which the page focuses after a fill from the menu. */
  readonly controlRef?: Ref<HTMLInputElement>
  /** The handlers that watch the focus and the keys around the control and the menu under it. */
  readonly anchorHandlers?: Pick<
    HTMLAttributes<HTMLDivElement>,
    'onBlur' | 'onFocus' | 'onKeyDown'
  >
  /** What stands under the control: the browser's menu of saved details. */
  readonly children?: ReactNode
}

/** What every kind of control of a field carries: its name, its token, its value, its look and its error marks. */
interface ControlProps {
  readonly id: string
  readonly name: FieldId
  readonly autoComplete: FieldId
  readonly className: string
  readonly disabled: boolean
  readonly onChange: (
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => void
  readonly value: string
  readonly 'aria-describedby': string | undefined
  readonly 'aria-invalid': true | undefined
  readonly 'aria-required': true | undefined
  readonly 'data-autofilled': '' | undefined
  readonly 'data-invalid': '' | undefined
}

/**
 * Says where a field's value came from, in words, for the note under the control.
 *
 * @param origin - The field's origin.
 * @param isDisabled - Whether the field takes no value.
 * @returns The note, or an empty string for a field that needs none.
 *
 * @example
 * ```ts
 * noteOf('autofilled', false) // => 'Filled by the browser'
 * ```
 */
function noteOf(origin: FieldState['origin'], isDisabled: boolean): string {
  // A disabled field says why it stays empty
  if (isDisabled) {
    return 'Disabled: a fill leaves this field empty'
  }
  // A field the reader typed, or never touched, has nothing to say about its origin
  if (origin === 'autofilled') {
    return 'Filled by the browser'
  }
  return origin === 'edited' ? 'Edited after the browser filled it' : ''
}

/**
 * Collects what every control of a field carries: its `autocomplete` token, its value, the marks of an error and the
 * attributes that the looks of the tint and of an error read.
 *
 * {@link FieldRow} calls it once for each field.
 *
 * @param props - The field's row props.
 * @returns The props to spread on the control.
 */
function controlPropsOf({
  spec,
  field,
  error,
  isDisabled,
  onChange,
}: FieldRowProps): ControlProps {
  const controlId = controlIdOf(spec.id)
  const hasError = error !== undefined
  return {
    id: controlId,
    name: spec.id,
    autoComplete: spec.id,
    className: INPUT_CLASS,
    disabled: isDisabled,
    onChange: (event): void => {
      onChange(spec.id, event.currentTarget.value)
    },
    value: field.value,
    // The control takes the error's sentence as its description, so that a screen reader reads it with the label
    'aria-describedby': hasError ? `${controlId}-error` : undefined,
    'aria-invalid': hasError ? true : undefined,
    'aria-required': spec.isRequired ? true : undefined,
    'data-autofilled': field.origin === 'autofilled' ? '' : undefined,
    'data-invalid': hasError ? '' : undefined,
  }
}

/** What {@link FieldControl} draws. */
interface FieldControlProps {
  /** The kind of control. */
  readonly kind: FieldSpec['control']
  /** What every control carries. */
  readonly shared: ControlProps
  /** The ref of a one-line control. */
  readonly controlRef: Ref<HTMLInputElement> | undefined
}

/**
 * The control of a field: a text area for the street address, a select for the country, an input for the rest. Each
 * carries the same token, value and error marks.
 *
 * @param props - The kind, and what every control carries.
 * @returns The control.
 */
function FieldControl({
  kind,
  shared,
  controlRef,
}: FieldControlProps): ReactElement {
  // Each kind of control has its own element
  switch (kind) {
    case 'textarea':
      return <textarea {...shared} rows={2} />
    case 'select':
      return (
        <select {...shared} className={SELECT_CLASS}>
          <option value="">Choose a country</option>
          {COUNTRIES.map((country) => (
            <option key={country} value={country}>
              {country}
            </option>
          ))}
        </select>
      )
    default:
      return <input {...shared} ref={controlRef} type={kind} />
  }
}

/**
 * One field of the contact form: its label, the `autocomplete` token it carries written out, its control, a note that
 * says where its value came from, and the sentence of its error. The control is a real input, text area or select
 * that carries the real token, so a real browser may offer its own saved details too.
 *
 * The specimen draws one for each field of the form.
 *
 * @param props - The field, its state, its error and what the control reports.
 * @returns The field's row.
 *
 * @example
 * ```tsx
 * <FieldRow error={undefined} field={field} isDisabled={false} onChange={setValue} spec={spec} />
 * ```
 */
export function FieldRow(props: FieldRowProps): ReactElement {
  const { spec, field, error, isDisabled, controlRef, anchorHandlers } = props
  const note = noteOf(field.origin, isDisabled)
  return (
    <div
      className={FIELD_ROW_CLASS}
      data-field={spec.id}
      data-origin={field.origin}
    >
      <div className={LABEL_LINE_CLASS}>
        <label className={LABEL_CLASS} htmlFor={controlIdOf(spec.id)}>
          {spec.label}
          {spec.isRequired ? '' : ' (optional)'}
        </label>
        <code className={TOKEN_CLASS} data-token="">
          autocomplete=&quot;{spec.id}&quot;
        </code>
      </div>
      <div className="relative" {...anchorHandlers}>
        <FieldControl
          controlRef={controlRef}
          kind={spec.control}
          shared={controlPropsOf(props)}
        />
        {props.children}
      </div>
      {note === '' ? null : <p className={NOTE_CLASS}>{note}</p>}
      {spec.isRequired ? (
        <div className="grid">
          <span
            aria-hidden="true"
            className={`${ERROR_CLASS} invisible col-start-1 row-start-1 before:content-[attr(data-sentence)]`}
            data-sentence="Error: Enter an email address with an @ sign."
          />
          {error === undefined ? null : (
            <p
              className={`${ERROR_CLASS} col-start-1 row-start-1`}
              id={`${controlIdOf(spec.id)}-error`}
            >
              Error: {error}
            </p>
          )}
        </div>
      ) : error === undefined ? null : (
        <p className={ERROR_CLASS} id={`${controlIdOf(spec.id)}-error`}>
          Error: {error}
        </p>
      )}
    </div>
  )
}
