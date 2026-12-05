import { useId, useState } from 'react'
import type { ReactElement } from 'react'

import { FIELD_CLASS, FIELD_LABEL_CLASS, INPUT_CLASS } from './class-names.ts'

/** What {@link NumberField} draws. */
interface NumberFieldProps {
  /** The field's short label, which also names the input. */
  readonly label: string
  /** The number the layer has now. */
  readonly value: number
  /** Called with a whole number each time the text is one. */
  readonly onValue: (value: number) => void
}

/**
 * A field for one number of a layer. It keeps the text the reader is typing, so that a field can be cleared and typed
 * again, and gives the layer a number each time the text is a whole one. When the layer's number changes from outside
 * (another layer is chosen, or the value was brought to its range) the text follows it, and leaving the field puts the
 * layer's own number back.
 *
 * Drawn by {@link InspectorPanel} for each number of a section.
 *
 * @param props - The label, the layer's number and the handler.
 * @returns The labelled input.
 *
 * @example
 * ```tsx
 * <NumberField label="Width" onValue={setWidth} value={232} />
 * ```
 */
export function NumberField({
  label,
  value,
  onValue,
}: NumberFieldProps): ReactElement {
  const id = useId()
  const [draft, setDraft] = useState(String(value))
  const [seen, setSeen] = useState(value)
  // The layer's number changed under the field: the text follows it
  if (seen !== value) {
    setSeen(value)
    setDraft(String(value))
  }
  return (
    <div className={FIELD_CLASS}>
      <label className={FIELD_LABEL_CLASS} htmlFor={id}>
        {label}
      </label>
      <input
        className={INPUT_CLASS}
        id={id}
        inputMode="numeric"
        onBlur={() => {
          setDraft(String(value))
        }}
        onChange={(event) => {
          const text = event.currentTarget.value
          setDraft(text)
          // Only a whole number, with an optional minus, reaches the layer
          if (/^-?\d+$/u.test(text)) {
            onValue(Number(text))
          }
        }}
        type="text"
        value={draft}
      />
    </div>
  )
}
