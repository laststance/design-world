import { Field } from '@base-ui/react/field'
import type { ReactElement } from 'react'

import { holdInPlace } from '../summary-place.ts'

import {
  DATE_FIELD_CLASS,
  DATE_HINT_CLASS,
  ERROR_CLASS,
  FIELD_BASE_CLASS,
  FIELD_CLASS,
  HINT_CLASS,
  LABEL_CLASS,
} from './class-names.ts'
import { LANGUAGES } from './filter-fields.ts'
import type { FieldName, FIELDS } from './filter-fields.ts'

/** The field table's entry for one field. */
type Spec = (typeof FIELDS)[number]

/** What {@link FilterField} draws. */
interface FilterFieldProps {
  /** The field's entry in the table of fields. */
  readonly spec: Spec
  /** What the field holds. */
  readonly value: string
  /** The sentence that says what is wrong with the field; `undefined` while it is right. */
  readonly problem: string | undefined
  /** Called with the field's name and its new text on every change. */
  readonly onChange: (name: FieldName, value: string) => void
}

/** The `type` of the input that draws each kind of field that is no date and no choice. */
const INPUT_TYPES = {
  text: 'text',
  number: 'number',
} as const

/** What an empty date field says while the keyboard is not in it: no day limits the search. */
const EMPTY_DATE_HINT = 'Any day'

/**
 * The control of a date field: the browser's own date input, which opens its calendar, with a hint over it while it is
 * empty and the keyboard is not in it (#685: WebKit drew today's date in grey in an empty field, as if it were chosen).
 * While the keyboard is in the field, its own text comes back to be typed into; the classes read both from the field
 * ({@link DATE_FIELD_CLASS}, {@link DATE_HINT_CLASS}).
 *
 * {@link FieldControl} draws it for the From date and To date fields.
 *
 * @param props - The field and its value.
 * @returns The input and its hint.
 */
function DateControl({
  spec,
  value,
  onChange,
}: FilterFieldProps): ReactElement {
  return (
    <div className="relative">
      <Field.Control
        className={`${FIELD_BASE_CLASS} ${FIELD_CLASS} ${DATE_FIELD_CLASS}`}
        // An empty field shows the hint over it while the keyboard is elsewhere
        data-empty={value === '' ? '' : undefined}
        onValueChange={(next) => {
          onChange(spec.name, next)
        }}
        type="date"
        value={value}
      />
      <span aria-hidden="true" className={DATE_HINT_CLASS}>
        {EMPTY_DATE_HINT}
      </span>
    </div>
  )
}

/**
 * The control of one field: a native select for the language, and an input of the right type for the others. A number
 * takes whole numbers with a stepper, a date opens the browser's own calendar, a text field turns off the browser's
 * guesses. A choice in the select holds the select under the reader's pointer while the applied filters above it grow
 * ({@link holdInPlace}).
 *
 * @param props - The field and its value.
 * @returns The control, inside the field that {@link FilterField} draws.
 */
function FieldControl(props: FilterFieldProps): ReactElement {
  const { spec, value, onChange } = props
  const className = `${FIELD_BASE_CLASS} ${FIELD_CLASS}`
  // A date keeps a hint over its field while it is empty
  if (spec.control === 'date') {
    return <DateControl {...props} />
  }
  // The language is a choice from a short list, so the browser's own select is the picker
  if (spec.control === 'select') {
    return (
      <Field.Control
        className={className}
        onChange={(event) => {
          // The chip the choice writes may wrap the applied filters above onto one more row: the select stays where it
          // stood, as Chromium's and Firefox's scroll anchoring keep it and WebKit, which has none, did not (#951)
          holdInPlace(event.currentTarget)
          onChange(spec.name, event.currentTarget.value)
        }}
        render={
          <select value={value}>
            <option value="">Any language</option>
            {LANGUAGES.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        }
      />
    )
  }
  return (
    <Field.Control
      autoCapitalize="off"
      autoComplete="off"
      className={className}
      inputMode={spec.control === 'number' ? 'numeric' : undefined}
      min={spec.control === 'number' ? 0 : undefined}
      onValueChange={(next) => {
        onChange(spec.name, next)
      }}
      placeholder={'example' in spec ? spec.example : undefined}
      spellCheck={false}
      step={spec.control === 'number' ? 1 : undefined}
      type={INPUT_TYPES[spec.control]}
      value={value}
    />
  )
}

/**
 * One labelled field of the form: its label, its control, a sentence that says what it asks for and, when its text
 * cannot be applied, the sentence that says what is wrong, next to it. A field with a problem is marked invalid for
 * assistive technology, and its control points to both sentences.
 *
 * The form draws one for each entry of the table of fields ({@link FIELDS}).
 *
 * @param props - The field, its value, its problem and the change handler.
 * @returns The field.
 *
 * @example
 * ```tsx
 * <FilterField onChange={change} problem={undefined} spec={FIELDS[0]} value="design" />
 * ```
 */
export function FilterField(props: FilterFieldProps): ReactElement {
  const { spec, problem } = props
  return (
    <Field.Root
      className="flex min-w-0 flex-col gap-1"
      data-field={spec.name}
      invalid={problem !== undefined}
      name={spec.name}
    >
      <Field.Label className={LABEL_CLASS}>{spec.label}</Field.Label>
      <FieldControl {...props} />
      <Field.Description className={HINT_CLASS}>{spec.hint}</Field.Description>
      <Field.Error className={ERROR_CLASS} match={problem !== undefined}>
        {problem}
      </Field.Error>
    </Field.Root>
  )
}
