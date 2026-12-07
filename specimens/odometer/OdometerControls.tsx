import { Button } from '@base-ui/react/button'
import { NumberField } from '@base-ui/react/number-field'
import type { ReactElement } from 'react'

import {
  CONTROLS_CLASS,
  CONTROL_BUTTON_CLASS,
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  STATUS_PANEL_CLASS,
} from './class-names.ts'
import { MAX_VALUE, MIN_VALUE } from './odometer-model.ts'

/** The id the number field's input carries, which its label points at. */
const FIELD_ID = 'odometer-value'

/** What {@link StatusPanel} draws. */
interface StatusPanelProps {
  /** The name of the odometer's state: Idle, Rolling up, Rolling down, Digit added, Digit removed, At zero or At the maximum. */
  readonly phaseName: string
  /** Whether the person asked their system for less motion. */
  readonly isMotionReduced: boolean
  /** The sentence that says what the last press did. */
  readonly message: string
}

/**
 * The panel above the number: the name of its state, whether the digits roll or change at once, and a sentence about the
 * last press. The panel keeps room for its longest sentence, so that a sentence that wraps never moves the buttons under
 * a pointer.
 *
 * The specimen draws it under its heading.
 *
 * @param props - The state's name, the motion setting and the sentence.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <StatusPanel isMotionReduced={false} message="Rolled up to 1,249." phaseName="Rolling up" />
 * ```
 */
export function StatusPanel({
  phaseName,
  isMotionReduced,
  message,
}: StatusPanelProps): ReactElement {
  return (
    <div className={STATUS_PANEL_CLASS}>
      <p className="text-xs text-neutral-300">
        State:{' '}
        <strong
          className="font-semibold text-neutral-50"
          data-odometer-phase=""
        >
          {phaseName}
        </strong>
        {' · '}
        Digits {isMotionReduced ? 'change at once' : 'roll'}
      </p>
      <p
        className="mt-1 text-sm text-neutral-100 tabular-nums"
        data-odometer-message=""
      >
        {message}
      </p>
    </div>
  )
}

/** What {@link OdometerControls} draws. */
interface OdometerControlsProps {
  /** The value the odometer shows. */
  readonly value: number
  /** Called with the value to set: the buttons ask for a value relative to the one shown, Random and Reset for their own. */
  readonly onSet: (value: number) => void
  /** Called with what the number field holds, `null` while it is empty. */
  readonly onField: (value: number | null) => void
  /** Called by the Random button. */
  readonly onRandom: () => void
}

/**
 * The controls under the number: minus one, plus one, plus ten, Random, Reset, and a number field that sets the value by
 * typing or by the arrow keys. Minus one stays in the tab order and says Disabled at zero, and plus one and plus ten do
 * the same at the highest value, as a button that has nothing to do should.
 *
 * The specimen draws it under the display.
 *
 * @param props - The value, and what to do for a button, the field and Random.
 * @returns The controls.
 *
 * @example
 * ```tsx
 * <OdometerControls onField={setField} onRandom={random} onSet={set} value={1248} />
 * ```
 */
export function OdometerControls({
  value,
  onSet,
  onField,
  onRandom,
}: OdometerControlsProps): ReactElement {
  return (
    <div className={CONTROLS_CLASS}>
      <Button
        className={CONTROL_BUTTON_CLASS}
        disabled={value <= MIN_VALUE}
        focusableWhenDisabled
        onClick={() => {
          onSet(value - 1)
        }}
      >
        −1
      </Button>
      <Button
        className={CONTROL_BUTTON_CLASS}
        disabled={value >= MAX_VALUE}
        focusableWhenDisabled
        onClick={() => {
          onSet(value + 1)
        }}
      >
        +1
      </Button>
      <Button
        className={CONTROL_BUTTON_CLASS}
        disabled={value >= MAX_VALUE}
        focusableWhenDisabled
        onClick={() => {
          onSet(value + 10)
        }}
      >
        +10
      </Button>
      <Button className={CONTROL_BUTTON_CLASS} onClick={onRandom}>
        Random
      </Button>
      <Button
        className={CONTROL_BUTTON_CLASS}
        onClick={() => {
          onSet(0)
        }}
      >
        Reset to 0
      </Button>
      <NumberField.Root
        className="max-[30rem]:basis-full"
        id={FIELD_ID}
        max={MAX_VALUE}
        min={MIN_VALUE}
        onValueChange={onField}
        value={value}
      >
        <label className={FIELD_LABEL_CLASS} htmlFor={FIELD_ID}>
          Set the value
        </label>
        <NumberField.Input className={FIELD_INPUT_CLASS} />
      </NumberField.Root>
    </div>
  )
}
