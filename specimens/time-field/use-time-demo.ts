import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'

import {
  emptyTime,
  formatMinutes,
  switchCycle,
  timeFromMinutes,
} from './time-model.ts'
import type { HourCycle, TimeRange, TimeState } from './time-model.ts'

/** The times the visit field allows: 9:00 AM to 5:30 PM, as minutes after midnight. */
export const VISIT_RANGE: TimeRange = { min: 540, max: 1050 }

/** The time the visit field starts on and the Fill button writes: 2:30 PM. */
const AFTERNOON_MINUTES = 870

/** The time the Too early button writes: 8:15 AM, before the range begins. */
const EARLY_MINUTES = 495

/** The time of the read-only field: 8:30 AM. */
export const CHECK_IN_MINUTES = 510

/** The time of the disabled field: 5:00 PM. */
export const LAST_ENTRY_MINUTES = 1020

/** The hour the Only the hour button writes. */
const SAMPLE_HOUR = 9

/** What the buttons under the fields write into the visit field. */
export type FillName = 'clear' | 'afternoon' | 'early' | 'hour-only'

/** What {@link useTimeDemo} gives the specimen. */
interface TimeDemo {
  /** What the visit field holds. */
  readonly visit: TimeState
  /** The clock every field is on. */
  readonly cycle: HourCycle
  /** What the last switch or button did, in words; empty after the next edit. */
  readonly notice: string
  /** Updates the visit field the way a segment asks; it forgets the notice. */
  readonly change: Dispatch<SetStateAction<TimeState>>
  /** Moves every field to the other clock. */
  readonly setCycle: (cycle: HourCycle) => void
  /** Writes one of the examples into the visit field. */
  readonly fill: (name: FillName) => void
}

/**
 * The state of the specimen: the visit field, the clock all the fields share, and the sentence about the last button or
 * switch. The other fields do not keep a state; they are written from their fixed times on the current clock.
 *
 * The specimen calls it once.
 *
 * @returns The state and what changes it.
 *
 * @example
 * ```ts
 * const demo = useTimeDemo()
 * demo.visit.hour // => 2
 * ```
 */
export function useTimeDemo(): TimeDemo {
  const [visit, setVisit] = useState<TimeState>(() =>
    timeFromMinutes(AFTERNOON_MINUTES, 12),
  )
  const [notice, setNotice] = useState('')
  const { cycle } = visit
  return {
    visit,
    cycle,
    notice,
    change: (next): void => {
      setNotice('')
      setVisit(next)
    },
    setCycle: (target): void => {
      const { state, clearedHour } = switchCycle(visit, target)
      setVisit(state)
      setNotice(
        clearedHour
          ? 'The hour was cleared: it had no AM or PM to place it on a 24-hour clock.'
          : `Now on the ${String(target)}-hour clock.`,
      )
    },
    fill: (name): void => {
      // Each button writes its own example, on the clock the field is on
      if (name === 'clear') {
        setVisit(emptyTime(cycle))
        setNotice('Cleared.')
        return
      }
      // Only the hour is written, so that the other parts stay empty
      if (name === 'hour-only') {
        setVisit({ ...emptyTime(cycle), hour: SAMPLE_HOUR })
        setNotice('Only the hour was written.')
        return
      }
      const minutes = name === 'early' ? EARLY_MINUTES : AFTERNOON_MINUTES
      setVisit(timeFromMinutes(minutes, cycle))
      setNotice(`Filled with ${formatMinutes(minutes, cycle)}.`)
    },
  }
}
