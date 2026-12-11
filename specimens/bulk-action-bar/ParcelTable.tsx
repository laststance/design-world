import { useEffect, useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'

import { ActionBar } from './ActionBar.tsx'
import {
  CELL_CLASS,
  CHECK_CELL_CLASS,
  CONTENT_CLASS,
  EMPTY_CLASS,
  HEAD_CELL_CLASS,
  MESSAGE_CLASS,
  LIST_BUTTON_CLASS,
  ROW_CLASS,
  STATUS_CLASS,
  TABLE_CLASS,
} from './class-names.ts'
import { PackPageFrame } from './PackParts.tsx'
import {
  everyParcelMessage,
  initialParcelState,
  parcelReducer,
  selectionLevelOf,
} from './parcel-model.ts'
import { ParcelCheckbox } from './ParcelCheckbox.tsx'
import { StateKey } from './StateKey.tsx'
import { isFocusLost, useBarExit } from './use-bar-exit.ts'

/**
 * Bulk action bar, Parcel list: a table of made-up parcels with a check box on each row and a select-all check box in
 * its header, which is mixed while only some rows are ticked. Ticking a row makes a bar appear at the bottom centre with
 * the count, the actions that apply to every ticked row and a Clear button; unticking the last row, Clear or Escape takes
 * the bar away. While the bar shows, each row's own Details button is off. Move is off, and says why, while a held parcel
 * is ticked, and Delete asks a second question. The bar leaves as it came, sinking and fading over 150 ms. A live region
 * says each change of the selection in a line that keeps the room of its longest sentence, and the end of the page keeps
 * room so that the bar never covers the last row.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bulk-action-bar--parcel-list`. The
 * state a specimen starts in makes no difference to a list, so it takes no props.
 *
 * @returns The page with the table, the bar while something is ticked, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <ParcelTable />
 * ```
 */
export default function ParcelTable(): ReactElement {
  const [state, dispatch] = useReducer(
    parcelReducer,
    undefined,
    initialParcelState,
  )
  const selectAllRef = useRef<HTMLElement>(null)
  const previousCount = useRef(0)
  const count = state.selectedIds.length
  const level = selectionLevelOf(state)
  // The bar stays on the page while it leaves, drawn from the selection it was last drawn from
  const { shown: barState, isLeaving } = useBarExit(state, count > 0)
  // A bar that goes away with the focus on one of its buttons leaves the focus on nothing: it goes to the header's check box
  useEffect(() => {
    // The selection was emptied and the page's focus fell to the document, or sits in a bar that is leaving
    if (previousCount.current > 0 && count === 0 && isFocusLost()) {
      // Handed on where it stands: the page does not scroll to the table's head under the pointer that pressed Archive
      handFocus(selectAllRef.current, { preventScroll: true })
    }
    previousCount.current = count
  }, [count])
  const leave = (event: KeyboardEvent<HTMLDivElement>): void => {
    // With nothing ticked there is nothing for Escape to put away, and the specimen's frame takes it
    if (event.key !== 'Escape' || count === 0) {
      return
    }
    event.preventDefault()
    dispatch({ type: state.isConfirmingDelete ? 'cancelDelete' : 'clear' })
  }
  return (
    <AppScreen>
      <PackPageFrame
        hasFloatingBar
        lead="Tick one or more parcels and a bar of actions appears. Clear, Escape or unticking the last parcel takes it away."
        title="Parcels to send"
      >
        <section
          className="flex max-w-3xl flex-col gap-2"
          data-open={count > 0 ? '' : undefined}
          data-specimen-overlay=""
          onKeyDown={leave}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid">
              {/* One unseen copy of each sentence the line can say: it keeps the room of the longest, so a press moves no row */}
              {everyParcelMessage().map((sentence) => (
                <span
                  aria-hidden="true"
                  className={`${MESSAGE_CLASS} invisible col-start-1 row-start-1 before:content-[attr(data-sentence)]`}
                  data-sentence={sentence}
                  key={sentence}
                />
              ))}
              <p
                className={`${MESSAGE_CLASS} col-start-1 row-start-1`}
                role="status"
              >
                {state.message}
              </p>
            </div>
            <button
              className={LIST_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'reset' })
              }}
              type="button"
            >
              Reset the list
            </button>
          </div>
          {state.parcels.length === 0 ? (
            <p className={EMPTY_CLASS}>
              No parcels left. Reset the list to get them back.
            </p>
          ) : (
            <table className={TABLE_CLASS}>
              <caption className="sr-only">Parcels waiting to be sent</caption>
              <thead>
                <tr>
                  <th
                    className={`${HEAD_CELL_CLASS} w-14 text-center [&>[role=checkbox]]:mx-auto [&>[role=checkbox]]:flex`}
                    scope="col"
                  >
                    <ParcelCheckbox
                      checked={level === 'all'}
                      indeterminate={level === 'some'}
                      label="Select all parcels"
                      onToggle={() => {
                        dispatch({ type: 'toggleAll' })
                      }}
                      ref={selectAllRef}
                    />
                  </th>
                  <th className={HEAD_CELL_CLASS} scope="col">
                    Parcel
                  </th>
                  <th className={HEAD_CELL_CLASS} scope="col">
                    Status
                  </th>
                  <th className={`${HEAD_CELL_CLASS} text-right`} scope="col">
                    <span className="sr-only">Row action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.parcels.map((parcel) => {
                  const isSelected = state.selectedIds.includes(parcel.id)
                  return (
                    <tr
                      className={ROW_CLASS}
                      data-selected={isSelected ? '' : undefined}
                      key={parcel.id}
                    >
                      <td className={CHECK_CELL_CLASS}>
                        <ParcelCheckbox
                          checked={isSelected}
                          label={`Select ${parcel.name}`}
                          onToggle={() => {
                            dispatch({ type: 'toggle', id: parcel.id })
                          }}
                        />
                      </td>
                      <th className={`${CELL_CLASS} font-medium`} scope="row">
                        {parcel.name}
                        <span className={CONTENT_CLASS}>{parcel.content}</span>
                      </th>
                      <td className={`${CELL_CLASS} ${STATUS_CLASS}`}>
                        {parcel.status}
                      </td>
                      <td className={`${CELL_CLASS} text-right`}>
                        <button
                          aria-label={`Details of ${parcel.name}`}
                          className={LIST_BUTTON_CLASS}
                          disabled={count > 0}
                          onClick={() => {
                            dispatch({ type: 'details', id: parcel.id })
                          }}
                          type="button"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {barState === null ? null : (
            <ActionBar
              dispatch={dispatch}
              isLeaving={isLeaving}
              state={barState}
            />
          )}
        </section>
        <StateKey />
      </PackPageFrame>
    </AppScreen>
  )
}
