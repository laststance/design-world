import { useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  PHASE_NAMES,
  actionForKey,
  fieldsNoteOf,
  finderReducer,
  initialFinderState,
  phaseOf,
  searchAddresses,
  secondaryActionOf,
} from './address-model.ts'
import type { AddressField } from './address-model.ts'
import { AddressFieldset } from './AddressFieldset.tsx'
import {
  EXAMPLES_CLASS,
  FINDER_CLASS,
  NONE_FOUND_CLASS,
  QUIET_ACTION_CLASS,
} from './class-names.ts'
import { ExampleQueries } from './ExampleQueries.tsx'
import { FinderCombobox } from './FinderCombobox.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Address autocomplete, Finder: a made-up address finder. The reader types a postcode or a street into a combobox and a
 * list of matching addresses opens under it; the Up and Down arrows move through it with the focus staying in the
 * input, Enter chooses the highlighted match, and Escape shuts the list and then clears the text. A chosen address
 * fills four structured fields that stay editable. A query with no match says so in words, and Enter it by hand always
 * puts the finder away and leaves the four fields to type. A live region says the count of matches and each step, and a
 * key under the finder names every state. Every street, town and postcode is made up.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `address-autocomplete--finder`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its finder, its fields and its key.
 *
 * @example
 * ```tsx
 * <AddressFinder />
 * ```
 */
export default function AddressFinder(): ReactElement {
  const [state, dispatch] = useReducer(
    finderReducer,
    undefined,
    initialFinderState,
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const firstFieldRef = useRef<HTMLInputElement>(null)
  const phase = phaseOf(state)
  const { shown } = searchAddresses(state.query)
  const secondary = secondaryActionOf(state)

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const action = actionForKey(
      event.key,
      state.isOpen && shown.length > 0,
      state.activeIndex >= 0,
      state.query !== '',
    )
    // Only the keys the combobox uses are taken; every other key types
    if (action === null) {
      return
    }
    event.preventDefault()
    dispatch(action)
  }

  const typeQuery = (query: string): void => {
    dispatch({ type: 'type', query })
  }

  const typeExample = (query: string): void => {
    typeQuery(query)
    inputRef.current?.focus({ preventScroll: true })
  }

  const pressSecondary = (): void => {
    // The part of the page the button brings is there before the focus goes to it
    flushSync(() => {
      dispatch({ type: secondary.kind })
    })
    const target = secondary.kind === 'manual' ? firstFieldRef : inputRef
    target.current?.focus({ preventScroll: true })
  }

  const changeField = (field: AddressField, value: string): void => {
    dispatch({ type: 'field', field, value })
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-neutral-50">
            Delivery address
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            A made-up address finder. Every street, town and postcode here is
            invented, and nothing is looked up or sent.
          </p>
        </header>
        <div className="min-h-32 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-24">
          <p className="text-xs text-neutral-300">
            State:{' '}
            <strong
              className="font-semibold text-neutral-50"
              data-finder-phase=""
            >
              {PHASE_NAMES[phase]}
            </strong>
          </p>
          <p className="mt-1 text-sm text-neutral-100" role="status">
            {state.message}
          </p>
        </div>
        <div className={EXAMPLES_CLASS}>
          <button
            className={QUIET_ACTION_CLASS}
            onClick={pressSecondary}
            type="button"
          >
            {secondary.label}
          </button>
        </div>
        {state.mode === 'search' ? (
          <section className={FINDER_CLASS}>
            <FinderCombobox
              activeIndex={state.activeIndex}
              inputRef={inputRef}
              isOpen={state.isOpen}
              label={
                state.hasChosen
                  ? 'Find a different address'
                  : 'Find your address'
              }
              onBlur={() => {
                dispatch({ type: 'blur' })
              }}
              onChoose={(index) => {
                dispatch({ type: 'choose', index })
              }}
              onKeyDown={handleKeyDown}
              onQuery={typeQuery}
              query={state.query}
              shown={shown}
            />
            <ExampleQueries onPick={typeExample} />
            {phase === 'none-found' ? (
              <p className={NONE_FOUND_CLASS} data-none-found="">
                No address found for {state.query.trim()}. Check what you typed,
                or enter the address by hand.
              </p>
            ) : null}
          </section>
        ) : null}
        {state.mode === 'manual' || state.hasChosen ? (
          <AddressFieldset
            fields={state.fields}
            firstFieldRef={firstFieldRef}
            note={fieldsNoteOf(state.mode)}
            onField={changeField}
          />
        ) : null}
        <StateKey />
      </div>
    </AppScreen>
  )
}
