import { useEffect, useReducer } from 'react'
import type { ReactElement } from 'react'

import { countWords } from '../../lib/count-words.ts'
import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  busyReducer,
  EMPTY_LINE,
  FAILURE_LINE,
  initialBusyModel,
  isRegionBusy,
  ROW_DELAY_MS,
  ROWS,
  shouldFinish,
  skeletonRowCount,
  stateOf,
  STATE_NAMES,
} from './busy-model.ts'
import type { LoadPhase, Marking, Outcome } from './busy-model.ts'
import {
  ATTRIBUTE_CLASS,
  BUTTON_CLASS,
  COLUMNS_CLASS,
  CONTROLS_CLASS,
  EMPTY_CLASS,
  EXPLAIN_CLASS,
  FAILURE_ROW_CLASS,
  REGION_CLASS,
  ROW_CLASS,
  SKELETON_BAR_CLASS,
  SKELETON_BAR_WIDTHS,
  SKELETON_PULSE_CLASS,
  SKELETON_ROW_CLASS,
  SPOKEN_CLASS,
  SPOKEN_LIST_CLASS,
  STATUS_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'

/** The three ways to mark the region, as the radio row offers them. */
const MARKING_CHOICES: readonly {
  readonly value: Marking
  readonly label: string
}[] = [
  { value: 'none', label: 'No aria-busy' },
  { value: 'cleared', label: 'Cleared when done' },
  { value: 'stuck', label: 'Never cleared' },
]

/** The two ends of the request, as the radio row offers them. */
const OUTCOME_CHOICES: readonly {
  readonly value: Outcome
  readonly label: string
}[] = [
  { value: 'succeeds', label: 'Succeeds' },
  { value: 'fails', label: 'Fails' },
]

/** What the marking does, said under the strip. */
const MARKING_EXPLANATION: Readonly<Record<Marking, string>> = {
  none: 'With no flag, every chunk is a change of a live region, so a reader hears fragments of a list that is not finished.',
  cleared:
    'The flag is set before the first row and taken down where the update ends, so the reader hears the result once.',
  stuck:
    'The flag was set and the end of the update never took it down, so the region stays silent, even for its own error.',
}

/**
 * Busy state: a made-up results list that arrives one row at a time into a real polite live region. A radio marks the
 * region in one of three ways: with no `aria-busy`, with `aria-busy` set while it loads and taken down at the end, or
 * set and never taken down. A second radio makes the request succeed or fail after three rows. Under the region, a
 * strip says what a screen reader reads about it: a row at a time, once at the end, or nothing at all. A line outside
 * the region says that work is going on, because the flag silences and does not inform. A key names the four states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `busy-state--results`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the controls, the region, the strip and the key.
 *
 * @example
 * ```tsx
 * <BusyState />
 * ```
 */
export default function BusyState(): ReactElement {
  const [model, dispatch] = useReducer(busyReducer, undefined, initialBusyModel)

  // While the request runs a chunk arrives at every tick, and the last tick ends the request
  useEffect(() => {
    // Only a request that is running waits for its next chunk
    if (model.phase !== 'loading') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: shouldFinish(model) ? 'finish' : 'row' })
    }, ROW_DELAY_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [model])

  const isBusy = isRegionBusy(model)
  const arrivedRows = ROWS.slice(0, model.arrived)
  // One skeleton row for each row still to come, at the place the row will stand
  const skeletonPlaces = Array.from(
    { length: skeletonRowCount(model) },
    (_, index) => model.arrived + index,
  )
  const status = statusOf(model.phase, model.arrived)
  return (
    <AppScreen>
      <PickerPage
        hideHeadWhenFramed
        lead="Load the results with each marking and read what a screen reader would say about the list."
        title="Busy state"
      >
        <div className={CONTROLS_CLASS}>
          <button
            className={BUTTON_CLASS}
            data-specimen-start=""
            onClick={() => {
              dispatch({ type: 'load' })
            }}
            type="button"
          >
            Load results
          </button>
          <RadioRow
            choices={MARKING_CHOICES}
            label="Marking"
            onChange={(marking) => {
              dispatch({ type: 'marking', marking })
            }}
            value={model.marking}
          />
          <RadioRow
            choices={OUTCOME_CHOICES}
            label="Request"
            onChange={(outcome) => {
              dispatch({ type: 'outcome', outcome })
            }}
            value={model.outcome}
          />
        </div>
        <p className={STATUS_CLASS} data-busy-status="" role="status">
          {status}
        </p>
        <div className={COLUMNS_CLASS} data-busy-state={stateOf(model)}>
          <div>
            <ul
              aria-busy={isBusy ? true : undefined}
              aria-label="Search results"
              aria-live="polite"
              className={REGION_CLASS}
            >
              {/* Before the first load the frame names itself, in words, so that the box is never bare */}
              {model.phase === 'idle' ? (
                <li className={EMPTY_CLASS}>{EMPTY_LINE}</li>
              ) : null}
              {arrivedRows.map((row) => (
                <li className={ROW_CLASS} key={row}>
                  {row}
                </li>
              ))}
              {/* A row still to come is a picture of a row: hidden from a screen reader, which hears the real row */}
              {skeletonPlaces.map((place) => (
                <li
                  aria-hidden="true"
                  className={SKELETON_ROW_CLASS}
                  data-skeleton=""
                  key={`skeleton-${String(place)}`}
                >
                  <span
                    className={`${SKELETON_BAR_CLASS} ${SKELETON_PULSE_CLASS} ${SKELETON_BAR_WIDTHS[place] ?? 'w-1/2'}`}
                  />
                </li>
              ))}
              {model.phase === 'failed' ? (
                <li className={FAILURE_ROW_CLASS}>{FAILURE_LINE}</li>
              ) : null}
            </ul>
            <p className={ATTRIBUTE_CLASS}>
              {isBusy ? 'aria-busy="true"' : 'aria-busy not set'} ·{' '}
              {STATE_NAMES[stateOf(model)]}
            </p>
          </div>
          <div className={SPOKEN_CLASS} data-busy-spoken="">
            <p className="mb-1 text-xs font-semibold text-sky-200">
              About the results, a screen reader says
            </p>
            {model.spoken.length === 0 ? (
              <p className="text-neutral-300">Nothing yet.</p>
            ) : (
              <ol className={SPOKEN_LIST_CLASS}>
                {model.spoken.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            )}
            <p className={EXPLAIN_CLASS}>
              {MARKING_EXPLANATION[model.marking]}
            </p>
          </div>
        </div>
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}

/**
 * Words the status line outside the region: it says that work is going on and how it ended, because the busy flag only
 * silences the region and informs nobody.
 *
 * @param phase - Where the load is.
 * @param arrived - How many rows have arrived.
 * @returns The sentence; empty before the first load.
 *
 * @example
 * ```ts
 * statusOf('loading', 2) // => 'Loading results, 2 of 5 so far.'
 * ```
 */
function statusOf(phase: LoadPhase, arrived: number): string {
  // The line says what the request is doing right now
  switch (phase) {
    case 'idle':
      return ''
    case 'loading':
      return `Loading results, ${String(arrived)} of ${String(ROWS.length)} so far.`
    case 'done':
      return `Loaded ${countWords(arrived, 'result', 'results')}.`
    case 'failed':
      return 'Loading stopped. The results below are partial.'
  }
}
