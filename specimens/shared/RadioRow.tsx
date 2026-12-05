import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useId } from 'react'
import type { ReactElement } from 'react'

import {
  RADIO_CHOICE_CLASS,
  RADIO_GROUP_CLASS,
  RADIO_LABEL_CLASS,
  RADIO_ROW_CLASS,
} from './radio-row-class-names.ts'

/** One choice of a {@link RadioRow}: the value it stands for and the words it shows. */
interface RadioChoice<Value extends string> {
  /** The value the choice stands for. */
  readonly value: Value
  /** The words of the choice. */
  readonly label: string
}

/** What {@link RadioRow} draws. */
interface RadioRowProps<Value extends string> {
  /** The setting's name, which also names the group for assistive technology. */
  readonly label: string
  /** The choice that is on. */
  readonly value: Value
  /** The choices, in the order they stand. */
  readonly choices: readonly RadioChoice<Value>[]
  /** What happens when the reader picks another choice. */
  readonly onChange: (value: Value) => void
}

/**
 * A setting with a few choices, one of them on: the setting's name and a pill of radio buttons. It is a Base UI radio
 * group, so the arrow keys move between the choices and a Tab stops once on it.
 *
 * The Waffle menu's scenario switch and the Three dots' orientation switch draw it.
 *
 * @param props - The setting's name, the choice that is on, the choices and the change handler.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <RadioRow label="Dots" value="horizontal" choices={CHOICES} onChange={setOrientation} />
 * ```
 */
export function RadioRow<Value extends string>({
  label,
  value,
  choices,
  onChange,
}: RadioRowProps<Value>): ReactElement {
  const labelId = useId()
  return (
    <div className={RADIO_ROW_CLASS}>
      <span className={RADIO_LABEL_CLASS} id={labelId}>
        {label}
      </span>
      <RadioGroup
        aria-labelledby={labelId}
        className={RADIO_GROUP_CLASS}
        onValueChange={onChange}
        value={value}
      >
        {choices.map((choice) => (
          <Radio.Root
            className={RADIO_CHOICE_CLASS}
            key={choice.value}
            value={choice.value}
          >
            {choice.label}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  )
}
