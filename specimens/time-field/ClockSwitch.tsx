import { Switch } from '@base-ui/react/switch'
import type { ReactElement } from 'react'

import {
  SWITCH_CLASS,
  SWITCH_LABEL_CLASS,
  SWITCH_THUMB_CLASS,
  SWITCH_TRACK_CLASS,
} from './class-names.ts'
import type { HourCycle } from './time-model.ts'

/** What {@link ClockSwitch} draws. */
interface ClockSwitchProps {
  /** The clock the fields are on. */
  readonly cycle: HourCycle
  /** Called with the clock the reader chose. */
  readonly onCycleChange: (cycle: HourCycle) => void
}

/**
 * The switch between the 12-hour and the 24-hour clock, built on Base UI's Switch (a `switch` role, Space toggles it)
 * and named by the words beside it. It is 44 px tall, so that a finger has a target.
 *
 * The specimen draws it above the fields.
 *
 * @param props - The clock and what to do when it changes.
 * @returns The switch with its label.
 *
 * @example
 * ```tsx
 * <ClockSwitch cycle={12} onCycleChange={setCycle} />
 * ```
 */
export function ClockSwitch({
  cycle,
  onCycleChange,
}: ClockSwitchProps): ReactElement {
  return (
    <label className={SWITCH_LABEL_CLASS}>
      <Switch.Root
        checked={cycle === 24}
        className={SWITCH_CLASS}
        onCheckedChange={(checked) => {
          onCycleChange(checked ? 24 : 12)
        }}
      >
        <span className={SWITCH_TRACK_CLASS}>
          <Switch.Thumb className={SWITCH_THUMB_CLASS} />
        </span>
      </Switch.Root>
      24-hour clock
    </label>
  )
}
