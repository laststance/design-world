import { Input } from '@base-ui/react/input'
import { NumberField } from '@base-ui/react/number-field'
import type { ReactElement } from 'react'

import {
  NUMBER_GROUP_CLASS,
  UNIT_CLASS,
  VALUE_INPUT_CLASS,
} from './class-names.ts'
import { CRITERIA_BY_ID } from './criteria.ts'
import { choiceItemsOf } from './pop-up-items.ts'
import { PopUp } from './PopUp.tsx'
import type { Condition, RuleValue } from './rule-model.ts'

/** The most characters a typed value takes, so that a long paste cannot stretch the sentence of the rules. */
const MAX_TYPED_CHARACTERS = 40

/** What {@link ValueField} draws. */
interface ValueFieldProps {
  /** The row whose value it is. */
  readonly condition: Condition
  /** The row's number, which names the field ("Value of rule 2"). */
  readonly rowNumber: number
  /** The id of the note under the field (its error or its hint), which the field points to; none while there is no note. */
  readonly noteId: string | undefined
  /** Whether the value is entered and cannot be used, which marks the field invalid. */
  readonly isInvalid: boolean
  /** Called with the new value on every change. */
  readonly onValueChange: (value: RuleValue) => void
}

/**
 * The value of a row, drawn the way its criterion asks for it: a text field for words, a pop-up for a choice and a number
 * field (Base UI's NumberField, so the arrows and the numeric keyboard of a phone work) for a number with its unit after it.
 * A field that cannot be used says so to assistive technology and points to the sentence under it.
 *
 * Each row of the editor draws one.
 *
 * @param props - The row, its number, its note, whether it is invalid and the change handler.
 * @returns The field.
 *
 * @example
 * ```tsx
 * <ValueField condition={row} isInvalid={false} noteId={undefined} onValueChange={setValue} rowNumber={1} />
 * ```
 */
export function ValueField({
  condition,
  rowNumber,
  noteId,
  isInvalid,
  onValueChange,
}: ValueFieldProps): ReactElement {
  const criterion = CRITERIA_BY_ID[condition.criterion]
  const name = `Value of rule ${String(rowNumber)}`
  const { value } = condition
  // A choice is a pop-up of the criterion's options
  if (criterion.kind === 'choice') {
    return (
      <PopUp
        disabled={condition.locked}
        items={choiceItemsOf(condition.criterion)}
        label={name}
        onValueChange={onValueChange}
        value={typeof value === 'string' ? value : ''}
      />
    )
  }
  // A number is a number field with its unit written after it
  if (criterion.kind === 'number') {
    return (
      <NumberField.Root
        allowOutOfRange
        className="min-w-0"
        disabled={condition.locked}
        format={{ useGrouping: false }}
        locale="en-US"
        max={criterion.max}
        min={criterion.min}
        onValueChange={onValueChange}
        value={typeof value === 'number' ? value : null}
      >
        <NumberField.Group className={NUMBER_GROUP_CLASS}>
          <NumberField.Input
            aria-describedby={noteId}
            aria-invalid={isInvalid}
            aria-label={`${name} in ${criterion.unit}`}
            className={VALUE_INPUT_CLASS}
          />
          <span aria-hidden="true" className={UNIT_CLASS}>
            {criterion.unit}
          </span>
        </NumberField.Group>
      </NumberField.Root>
    )
  }
  // Words are a text field
  return (
    <Input
      aria-describedby={noteId}
      aria-label={name}
      autoCapitalize="off"
      autoComplete="off"
      className={VALUE_INPUT_CLASS}
      disabled={condition.locked}
      maxLength={MAX_TYPED_CHARACTERS}
      onValueChange={onValueChange}
      placeholder="Type a word"
      spellCheck={false}
      value={typeof value === 'string' ? value : ''}
    />
  )
}
