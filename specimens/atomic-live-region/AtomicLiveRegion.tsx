import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import { initialRegionState, regionReducer } from './atomic-model.ts'
import type { ExampleId } from './atomic-model.ts'
import { BUTTON_CLASS, CONTROLS_CLASS, REGIONS_CLASS } from './class-names.ts'
import { RegionCard } from './RegionCard.tsx'
import { StateKey } from './StateKey.tsx'

/** The two examples, as the radio row offers them. */
const EXAMPLE_CHOICES: readonly {
  readonly value: ExampleId
  readonly label: string
}[] = [
  { value: 'board', label: 'Flight status' },
  { value: 'chat', label: 'Chat lines' },
]

/**
 * Atomic live region: two real polite live regions that hold the same words and differ in one setting, `aria-atomic`
 * false and true. A button changes the gate of a flight row, or adds a chat line; under each region a strip says what a
 * screen reader reads: the changed value alone, such as B7, from the first, and the whole row from the second. A radio
 * switches to the chat, where the first setting is the right one and the second re-reads every line. A key under the
 * regions names the three settings, with the alert role, which is atomic without the attribute.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `atomic-live-region--board`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the two regions, their strips and the key.
 *
 * @example
 * ```tsx
 * <AtomicLiveRegion />
 * ```
 */
export default function AtomicLiveRegion(): ReactElement {
  const [state, dispatch] = useReducer(
    regionReducer,
    undefined,
    initialRegionState,
  )
  const isBoard = state.example === 'board'
  const name = isBoard ? 'Departures' : 'Chat'
  return (
    <AppScreen>
      <PickerPage
        hideHeadWhenFramed
        lead="Both boxes hold the same words. Change a part and read what a screen reader says about each."
        title="Atomic live region"
      >
        <RadioRow
          choices={EXAMPLE_CHOICES}
          label="Example"
          onChange={(example) => {
            dispatch({ type: 'example', example })
          }}
          value={state.example}
        />
        <div className={CONTROLS_CLASS}>
          <button
            className={BUTTON_CLASS}
            data-specimen-start=""
            onClick={() => {
              dispatch({ type: 'change' })
            }}
            type="button"
          >
            {isBoard ? 'Change the gate' : 'Add a line'}
          </button>
          <button
            className={BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'reset' })
            }}
            type="button"
          >
            Reset
          </button>
        </div>
        <div className={REGIONS_CLASS} data-example={state.example}>
          <RegionCard
            fragments={state.fragments}
            mode="partial"
            name={`${name}, not atomic`}
            note={
              isBoard
                ? 'Only the node that changed is read: B7, with nothing to say which flight moved.'
                : 'Only the new line is read, which is all a listener needs.'
            }
            spoken={state.spoken.partial}
          />
          <RegionCard
            fragments={state.fragments}
            mode="atomic"
            name={`${name}, atomic`}
            note={
              isBoard
                ? 'The whole row is read, so the flight, the gate and the time arrive together.'
                : 'Every line is read again for each new one, which is punishing in a stream.'
            }
            spoken={state.spoken.atomic}
          />
        </div>
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}
