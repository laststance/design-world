import type { ReactElement, Ref } from 'react'

import type { AddressField, AddressFields } from './address-model.ts'
import {
  FIELDS_CLASS,
  FIELD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  NOTE_CLASS,
} from './class-names.ts'

/** What each structured field is: its label and the `autocomplete` token it carries. */
const FIELD_SPECS: readonly {
  readonly field: AddressField
  readonly label: string
  readonly token: string
}[] = [
  { field: 'line1', label: 'Address line 1', token: 'address-line1' },
  {
    field: 'line2',
    label: 'Address line 2 (optional)',
    token: 'address-line2',
  },
  { field: 'town', label: 'Town', token: 'address-level2' },
  { field: 'postcode', label: 'Postcode', token: 'postal-code' },
]

/** What {@link AddressFieldset} draws. */
interface AddressFieldsetProps {
  /** The values of the four fields. */
  readonly fields: AddressFields
  /** The sentence that says where the values came from. */
  readonly note: string
  /** Called with the field and its new value on each change. */
  readonly onField: (field: AddressField, value: string) => void
  /** The ref of the first field, which the by-hand button moves the focus to. */
  readonly firstFieldRef: Ref<HTMLInputElement>
}

/**
 * The four structured fields of an address: two lines, a town and a postcode. They are plain inputs that stay editable
 * whether a chosen address filled them or the reader types them, because a database can be wrong or miss an address.
 *
 * The specimen draws it once an address is chosen and when the reader enters one by hand.
 *
 * @param props - The values, the note, what each change reports and the first field's ref.
 * @returns The fieldset.
 *
 * @example
 * ```tsx
 * <AddressFieldset fields={fields} firstFieldRef={ref} note="Chosen from the list." onField={setField} />
 * ```
 */
export function AddressFieldset({
  fields,
  note,
  onField,
  firstFieldRef,
}: AddressFieldsetProps): ReactElement {
  return (
    <fieldset className={FIELDS_CLASS}>
      <legend className="mb-2 text-sm font-semibold text-neutral-50">
        Your address
      </legend>
      {FIELD_SPECS.map((spec, index) => (
        <div className={FIELD_CLASS} key={spec.field}>
          <label className={LABEL_CLASS} htmlFor={`address-${spec.field}`}>
            {spec.label}
          </label>
          <input
            autoComplete={spec.token}
            className={INPUT_CLASS}
            id={`address-${spec.field}`}
            name={spec.field}
            onChange={(event) => {
              onField(spec.field, event.currentTarget.value)
            }}
            ref={index === 0 ? firstFieldRef : undefined}
            type="text"
            value={fields[spec.field]}
          />
        </div>
      ))}
      <p className={NOTE_CLASS}>{note}</p>
    </fieldset>
  )
}
