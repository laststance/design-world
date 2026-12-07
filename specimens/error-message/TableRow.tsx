import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
  TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { FormButton } from '../shared/FormButton.tsx'
import { ReservedLines } from '../shared/ReservedLines.tsx'

import {
  BOXES_CLASS,
  CHEVRON_CLASS,
  FIELD_CELL_CLASS,
  LABEL_CELL_CLASS,
  MESSAGES_CLASS,
  PART_CAPTION_CLASS,
  PART_CLASS,
  PART_WIDTH_CLASS,
  REQUIRED_BADGE_CLASS,
  ROW_CLASS,
  SELECT_CLASS,
  SELECT_WRAPPER_CLASS,
  TINT_CLASS,
} from './table-form-class-names.ts'
import { PARTS, REGIONS, reservedSentencesOf } from './table-form-model.ts'
import type {
  Part,
  PartErrors,
  PartId,
  PartValues,
  RowId,
} from './table-form-model.ts'

/** What {@link PartBox} draws. */
interface PartBoxProps {
  /** The part. */
  readonly part: Part
  /** What the part holds. */
  readonly value: string
  /** The sentence under the part, or an empty string. */
  readonly error: string
  /** Called with what the box holds after a key or a choice. */
  readonly onChange: (id: PartId, value: string) => void
}

/**
 * One box of a row with its caption: a box for words or digits, or a list of regions. A box whose part is wrong is marked
 * invalid and tied to its sentence, and Base UI's `data-invalid` look (the rose edge) takes the pink tint on top.
 *
 * {@link TableRow} draws one for each part of its row.
 *
 * @param props - The part, its value, its sentence and the change handler.
 * @returns The box with its caption.
 *
 * @example
 * ```tsx
 * <PartBox error="" onChange={handle} part={PARTS[0]} value="" />
 * ```
 */
function PartBox({ part, value, error, onChange }: PartBoxProps): ReactElement {
  const isWrong = error !== ''
  const messageId = `message-${part.id}`
  const shared = {
    'aria-describedby': isWrong ? messageId : undefined,
    'aria-invalid': isWrong ? true : undefined,
    'data-invalid': isWrong ? '' : undefined,
    'data-part': part.id,
    id: `part-${part.id}`,
    required: part.isRequired,
  }
  const widthClass =
    part.kind === 'digits' ? PART_WIDTH_CLASS.digits : PART_WIDTH_CLASS.words
  return (
    <div className={`${PART_CLASS} ${widthClass}`}>
      <label className={PART_CAPTION_CLASS} htmlFor={`part-${part.id}`}>
        {part.caption}
      </label>
      {/* A choice is a list with an empty first choice that asks for the choice; the rest are boxes */}
      {part.kind === 'choice' ? (
        <div className={SELECT_WRAPPER_CLASS}>
          <select
            {...shared}
            className={`${TEXT_CONTROL_CLASS} ${TINT_CLASS} ${SELECT_CLASS}`}
            onChange={(event) => {
              onChange(part.id, event.currentTarget.value)
            }}
            value={value}
          >
            <option value="">Choose a region</option>
            {REGIONS.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
          <span aria-hidden="true" className={CHEVRON_CLASS} />
        </div>
      ) : (
        <input
          {...shared}
          autoComplete="off"
          className={`${TEXT_CONTROL_CLASS} ${TINT_CLASS}`}
          inputMode={part.kind === 'digits' ? 'numeric' : 'text'}
          onChange={(event) => {
            onChange(part.id, event.currentTarget.value)
          }}
          type="text"
          value={value}
        />
      )}
    </div>
  )
}

/** What {@link TableRow} draws. */
interface TableRowProps {
  /** The row's id. */
  readonly id: RowId
  /** The words of the label cell. */
  readonly label: string
  /** Whether the row must be filled, which the badge in the label cell says. */
  readonly isRequired: boolean
  /** What every part holds. */
  readonly values: PartValues
  /** The sentence under every part. */
  readonly errors: PartErrors
  /** Called with what a box holds after a key or a choice. */
  readonly onChange: (id: PartId, value: string) => void
  /** What stands after the boxes of the row, such as the lookup button; nothing by default. */
  readonly aside?: ReactElement
}

/**
 * One row of the table: a label cell with its badge, the row's boxes, and under them one sentence for each part that is
 * wrong, each tied to its own box. A row whose parts are several boxes (the postcode, the phone number) gets a sentence
 * for the box that is wrong and none for the others.
 *
 * The specimen's table draws one row for each of {@link ROWS}.
 *
 * @param props - The row's id and words, its values and sentences, and what stands after its boxes.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <TableRow errors={errors} id="name" isRequired label="Name" onChange={handle} values={values} />
 * ```
 */
export function TableRow({
  id,
  label,
  isRequired,
  values,
  errors,
  onChange,
  aside,
}: TableRowProps): ReactElement {
  const parts = PARTS.filter((part) => part.row === id)
  const wrongParts = parts.filter((part) => errors[part.id] !== '')
  const reservedLines = parts.flatMap((part) => reservedSentencesOf(part))
  return (
    <div
      aria-labelledby={`row-${id}`}
      className={ROW_CLASS}
      data-row={id}
      role="group"
    >
      <div
        className={LABEL_CELL_CLASS}
        data-reaches-out="a table row's grey label cell is as tall as the cell of boxes beside it, as a table's cells are"
      >
        <span id={`row-${id}`}>{label}</span>
        {isRequired ? (
          <span className={REQUIRED_BADGE_CLASS}>Required</span>
        ) : null}
      </div>
      <div className={FIELD_CELL_CLASS}>
        <div className={BOXES_CLASS}>
          {parts.map((part) => (
            <PartBox
              error={errors[part.id]}
              key={part.id}
              onChange={onChange}
              part={part}
              value={values[part.id]}
            />
          ))}
          {aside}
        </div>
        {/* One sentence for each part that is wrong, each under the row and tied to its own box; the room of every sentence a part can say is kept, so that the press that brings them moves nothing under it */}
        {reservedLines.length > 0 ? (
          <ReservedLines lines={reservedLines}>
            {wrongParts.length > 0 ? (
              <ul className={MESSAGES_CLASS}>
                {wrongParts.map((part) => (
                  <li
                    className={FIELD_ERROR_CLASS}
                    id={`message-${part.id}`}
                    key={part.id}
                  >
                    <ErrorIcon className={ERROR_ICON_CLASS} />
                    <span>Error: {errors[part.id]}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </ReservedLines>
        ) : null}
      </div>
    </div>
  )
}

/**
 * The lookup button, as a button that waits until the postcode is complete: it is disabled, so it takes no press and no
 * focus until then.
 *
 * @param props - Whether the postcode is complete, and what a press does.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <LookupButton isReady={false} onLookup={fill} />
 * ```
 */
export function LookupButton({
  isReady,
  onLookup,
}: {
  readonly isReady: boolean
  readonly onLookup: () => void
}): ReactElement {
  return (
    <FormButton disabled={!isReady} onClick={onLookup} variant="secondary">
      Look up the address
    </FormButton>
  )
}
