import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  BUTTONS_CLASS,
  CONTROLS_CLASS,
  FIELDS_GRID_CLASS,
  KEY_NAME_CLASS,
  KEYS_LIST_CLASS,
  PANEL_CLASS,
  TEXT_BUTTON_CLASS,
  VALUE_CODE_CLASS,
  VALUE_LINE_CLASS,
} from './class-names.ts'
import { ClockSwitch } from './ClockSwitch.tsx'
import { StateKey } from './StateKey.tsx'
import { phaseOf, timeFromMinutes, valueOf } from './time-model.ts'
import { statusSentence } from './time-text.ts'
import { TimeInput } from './TimeInput.tsx'
import {
  CHECK_IN_MINUTES,
  LAST_ENTRY_MINUTES,
  useTimeDemo,
  VISIT_RANGE,
} from './use-time-demo.ts'
import type { FillName } from './use-time-demo.ts'

/** The buttons that fill the visit field, in the order they stand, each with its words. */
const FILL_BUTTONS: readonly {
  readonly name: FillName
  readonly label: string
}[] = [
  { name: 'clear', label: 'Clear' },
  { name: 'afternoon', label: 'Afternoon' },
  { name: 'early', label: 'Too early' },
  { name: 'hour-only', label: 'Hour only' },
]

/** The keys the segments take, each with what it does. */
const KEYS: readonly { readonly key: string; readonly does: string }[] = [
  { key: '0 to 9', does: 'fills the segment and moves on when it is full' },
  { key: 'ArrowUp, ArrowDown', does: 'step the segment and wrap round' },
  { key: 'PageUp, PageDown', does: 'step by 15 minutes or 3 hours' },
  { key: 'Home, End', does: 'jump to the least or the greatest' },
  { key: 'ArrowLeft, ArrowRight, Tab', does: 'move between the segments' },
  { key: 'Backspace, Delete', does: 'empty the segment' },
  { key: 'A, P', does: 'set AM or PM' },
]

/**
 * Time field, Segments: a form with a time field in a fake application. The time is typed into segments (the hour, the
 * minute and, on a 12-hour clock, AM or PM); each is a `spinbutton` that takes digits, steps with the arrows and empties
 * with Backspace, and a full segment moves on by itself. A switch turns the field to the 24-hour clock and keeps the time,
 * a range (9:00 AM to 5:30 PM) marks anything outside it invalid and says so in words, and the value a form would send is
 * written below as 24-hour text. Two more fields show the read-only and the disabled state, and a key under them names
 * every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `time-field--segments`. The state a
 * specimen starts in makes no difference to the field, so it takes no props.
 *
 * @returns The fake application with its fields, its controls and its key.
 *
 * @example
 * ```tsx
 * <TimeField />
 * ```
 */
export default function TimeField(): ReactElement {
  const demo = useTimeDemo()
  const { visit, cycle } = demo
  const value = valueOf(visit)
  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Book a visit
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Type a time into the first field, or step it with the arrow keys.
            Nothing is sent: the value is only written below.
          </p>
        </header>
        {/* The panel keeps the room of its longest lines on a phone: "Too early" writes a third line, and the panel grew
            96 to 98px above the samples, which moved 2px under the finger in WebKit, which has no scroll anchoring (#850) */}
        <div className="min-h-28 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20">
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong
              className="font-semibold text-neutral-50"
              data-time-phase=""
            >
              {phaseOf(visit, VISIT_RANGE)}
            </strong>
          </p>
          <p className="mt-1 text-sm text-neutral-100" role="status">
            {`${statusSentence('Visit time', visit, VISIT_RANGE)} ${demo.notice}`.trimEnd()}
          </p>
        </div>
        <section
          aria-labelledby="fields-heading"
          className={PANEL_CLASS}
          data-fields=""
        >
          <h2
            className="mb-4 text-base font-semibold text-neutral-50"
            id="fields-heading"
          >
            Times
          </h2>
          <div className={FIELDS_GRID_CLASS}>
            <TimeInput
              hint="Type digits, or step with ArrowUp and ArrowDown."
              id="visit"
              isStart
              label="Visit time"
              onChange={demo.change}
              range={VISIT_RANGE}
              state={visit}
            />
            <TimeInput
              hint="Read-only: its segments take focus but cannot be changed."
              id="check-in"
              isReadOnly
              label="Check-in opens"
              onChange={() => undefined}
              state={timeFromMinutes(CHECK_IN_MINUTES, cycle)}
            />
            <TimeInput
              hint="Disabled: nothing here takes focus."
              id="last-entry"
              isDisabled
              label="Last entry"
              onChange={() => undefined}
              state={timeFromMinutes(LAST_ENTRY_MINUTES, cycle)}
            />
          </div>
          <div className={`${CONTROLS_CLASS} mt-5`}>
            <ClockSwitch cycle={cycle} onCycleChange={demo.setCycle} />
            <div
              aria-label="Fill the visit time"
              className={BUTTONS_CLASS}
              role="group"
            >
              {FILL_BUTTONS.map((button) => (
                <Button
                  className={TEXT_BUTTON_CLASS}
                  data-fill={button.name}
                  key={button.name}
                  onClick={() => {
                    demo.fill(button.name)
                  }}
                >
                  {button.label}
                </Button>
              ))}
            </div>
          </div>
          <p className={`${VALUE_LINE_CLASS} mt-4`}>
            Value a form would send:{' '}
            <code className={VALUE_CODE_CLASS} data-time-value={value ?? ''}>
              {value ?? 'none yet'}
            </code>
          </p>
        </section>
        <section aria-labelledby="keys-heading" className={PANEL_CLASS}>
          <h2
            className="mb-3 text-base font-semibold text-neutral-50"
            id="keys-heading"
          >
            Keys in a segment
          </h2>
          <ul className={KEYS_LIST_CLASS}>
            {KEYS.map((entry) => (
              <li key={entry.key}>
                <kbd className={KEY_NAME_CLASS}>{entry.key}</kbd> {entry.does}
              </li>
            ))}
          </ul>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
