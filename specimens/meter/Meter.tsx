import { Meter as BaseMeter } from '@base-ui/react/meter'
import { useId, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  BUTTON_CLASS,
  BUTTON_ROW_CLASS,
  CARD_CLASS,
  CONTROLS_CLASS,
  HEAD_CLASS,
  INDICATOR_CLASS,
  LABEL_CLASS,
  LIMITS_CLASS,
  RANGE_CLASS,
  RANGE_LABEL_CLASS,
  REGION_CHIP_CLASS,
  REGION_DOT_CLASS,
  REPORT_LIST_CLASS,
  REPORT_VALUE_CLASS,
  TICK_CLASS,
  TRACK_CLASS,
  VALUE_CLASS,
} from './class-names.ts'
import {
  METER_HIGH,
  METER_LOW,
  METER_MAX,
  METER_MIN,
  STARTING_VALUE,
  easesFill,
  labelOf,
  reportOf,
  steppedValue,
  valueTextOf,
} from './meter-model.ts'
import type { MeterDirection, ValueSource } from './meter-model.ts'
import { StateKey } from './StateKey.tsx'

/** The two kinds of thing the meter can measure, as the radio row offers them. */
const DIRECTION_CHOICES: readonly {
  readonly value: MeterDirection
  readonly label: string
}[] = [
  { value: 'lower', label: 'Low (a drive)' },
  { value: 'higher', label: 'High (a battery)' },
]

/** How far the step buttons move the value. */
const STEP = 5

/**
 * Meter: a made-up drive that is some percent full, drawn as an element with the `meter` role. The range is cut by two
 * limits into three parts, and a switch decides which end is the good one, so that the same value is good for a battery
 * and bad for a drive. A slider and two step buttons move the value. A chip names the region in words, a report says what
 * a screen reader is given, and a key under the report names the five states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `meter--drive-and-battery`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the meter, its controls, its report and its key.
 *
 * @example
 * ```tsx
 * <Meter />
 * ```
 */
export default function Meter(): ReactElement {
  const [value, setValue] = useState(STARTING_VALUE)
  const [direction, setDirection] = useState<MeterDirection>('lower')
  // What moved the value last decides whether the fill eases to it or stands on it at once
  const [source, setSource] = useState<ValueSource>('button')
  const rangeId = useId()
  const report = reportOf(value, direction)
  /**
   * Moves the value by a button: the fill may ease to it.
   *
   * @param next - What the value becomes, from the value now.
   */
  const jumpTo = (next: (current: number) => number): void => {
    setSource('button')
    setValue(next)
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">Meter</h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            A meter shows a value on a fixed scale and is only read. Move the
            slider, then switch whether a low or a high value counts as good.
          </p>
        </header>
        <RadioRow
          choices={DIRECTION_CHOICES}
          label="Good is"
          onChange={setDirection}
          value={direction}
        />
        <div className={CARD_CLASS}>
          <BaseMeter.Root
            getAriaValueText={(_formattedValue, current) =>
              valueTextOf(current, direction)
            }
            max={METER_MAX}
            min={METER_MIN}
            value={value}
          >
            <div className={HEAD_CLASS}>
              <BaseMeter.Label className={LABEL_CLASS}>
                {labelOf(direction)}
              </BaseMeter.Label>
              <BaseMeter.Value className={VALUE_CLASS}>
                {(_formattedValue, current) => `${current}%`}
              </BaseMeter.Value>
            </div>
            <BaseMeter.Track className={`${TRACK_CLASS} mt-2`}>
              <BaseMeter.Indicator
                className={INDICATOR_CLASS}
                data-eased={easesFill(source) ? '' : undefined}
                data-region={report.region}
                // The fill is as wide as its track and slides in from the left: a movement the graphics processor draws
                style={{
                  width: '100%',
                  translate: `${String(((value - METER_MIN) / (METER_MAX - METER_MIN)) * 100 - 100)}% 0`,
                }}
              />
              <span
                aria-hidden="true"
                className={TICK_CLASS}
                style={{ left: `${METER_LOW}%` }}
              />
              <span
                aria-hidden="true"
                className={TICK_CLASS}
                style={{ left: `${METER_HIGH}%` }}
              />
            </BaseMeter.Track>
          </BaseMeter.Root>
          <div aria-hidden="true" className={LIMITS_CLASS}>
            <span
              className="absolute -translate-x-1/2"
              style={{ left: `${METER_LOW}%` }}
            >
              low {METER_LOW}
            </span>
            <span
              className="absolute -translate-x-1/2"
              style={{ left: `${METER_HIGH}%` }}
            >
              high {METER_HIGH}
            </span>
          </div>
          <p className={REGION_CHIP_CLASS}>
            <span
              aria-hidden="true"
              className={REGION_DOT_CLASS}
              data-region={report.region}
            />
            <span>{report.regionName}</span>
          </p>
          <div className={CONTROLS_CLASS}>
            <label className={RANGE_LABEL_CLASS} htmlFor={rangeId}>
              Set the value
            </label>
            <input
              className={RANGE_CLASS}
              id={rangeId}
              max={METER_MAX}
              min={METER_MIN}
              onChange={(event) => {
                // The slider is held: the fill stands on every value it passes through
                setSource('slider')
                setValue(Number(event.currentTarget.value))
              }}
              type="range"
              value={value}
            />
            <div className={BUTTON_ROW_CLASS}>
              <button
                className={BUTTON_CLASS}
                onClick={() => {
                  jumpTo((current) => steppedValue(current, -STEP))
                }}
                type="button"
              >
                Down {STEP}
              </button>
              <button
                className={BUTTON_CLASS}
                onClick={() => {
                  jumpTo((current) => steppedValue(current, STEP))
                }}
                type="button"
              >
                Up {STEP}
              </button>
              <button
                className={BUTTON_CLASS}
                onClick={() => {
                  jumpTo(() => METER_MIN)
                }}
                type="button"
              >
                Empty
              </button>
              <button
                className={BUTTON_CLASS}
                onClick={() => {
                  jumpTo(() => METER_MAX)
                }}
                type="button"
              >
                Full
              </button>
            </div>
          </div>
        </div>
        <section aria-labelledby="report-heading">
          <h2
            className="mb-2 text-base font-semibold text-neutral-50"
            id="report-heading"
          >
            What a screen reader is given
          </h2>
          <dl className={REPORT_LIST_CLASS}>
            <dt className="text-neutral-300">role</dt>
            <dd className={REPORT_VALUE_CLASS}>meter</dd>
            <dt className="text-neutral-300">aria-valuenow</dt>
            <dd className={REPORT_VALUE_CLASS}>{report.valueNow}</dd>
            <dt className="text-neutral-300">aria-valuemin</dt>
            <dd className={REPORT_VALUE_CLASS}>{METER_MIN}</dd>
            <dt className="text-neutral-300">aria-valuemax</dt>
            <dd className={REPORT_VALUE_CLASS}>{METER_MAX}</dd>
            <dt className="text-neutral-300">aria-valuetext</dt>
            <dd className={REPORT_VALUE_CLASS}>{report.valueText}</dd>
            <dt className="text-neutral-300">region</dt>
            <dd className={REPORT_VALUE_CLASS}>{report.regionName}</dd>
          </dl>
          <p className="mt-2 text-sm text-neutral-300">
            {report.regionSentence}
          </p>
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
