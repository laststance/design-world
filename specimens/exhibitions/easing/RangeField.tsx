import { useId } from 'react'
import type { ReactElement } from 'react'

import { FIELD_LABEL, RANGE } from '../shared/class-names.ts'

/** What a range field is given. */
interface RangeFieldProps {
  /** The field's name, as its label reads. */
  readonly label: string
  /** The value in words, written beside the label ("1200 ms"). */
  readonly valueWords: string
  /** The value in words for assistive technology, where the number alone says too little. */
  readonly spokenValue?: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  readonly onChange: (value: number) => void
}

/**
 * A native range input with its label and its value written beside it: the Duration and the Time of the easing pieces.
 * The input is 44px high so that a finger lands on it, and it takes the arrow keys, Home and End as any range does.
 *
 * "Twelve curves" and "Compare two" each render two of them.
 *
 * @param props - The label, the value and its words, the bounds and what to do on a change.
 * @returns The field.
 *
 * @example
 * ```tsx
 * <RangeField label="Time" max={100} min={0} onChange={setTime} step={1} value={50} valueWords="50%" />
 * ```
 */
export function RangeField({
  label,
  valueWords,
  spokenValue,
  value,
  min,
  max,
  step,
  onChange,
}: RangeFieldProps): ReactElement {
  const id = useId()
  return (
    <div>
      <label className="flex items-baseline justify-between" htmlFor={id}>
        <span className={FIELD_LABEL}>{label}</span>
        <span className="text-[16px] tabular-nums text-[var(--fg)]">
          {valueWords}
        </span>
      </label>
      <input
        aria-valuetext={spokenValue}
        className={RANGE}
        id={id}
        max={max}
        min={min}
        onChange={(event) => {
          onChange(Number(event.currentTarget.value))
        }}
        step={step}
        type="range"
        value={value}
      />
    </div>
  )
}
