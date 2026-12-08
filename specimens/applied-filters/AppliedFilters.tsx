import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PickerPage } from '../shared/PickerPage.tsx'

import { AppliedRow } from './AppliedRow.tsx'
import {
  COUNT_CLASS,
  EMPTY_CLASS,
  CLEAR_ALL_CLASS,
  LAYOUT_CLASS,
  LEGEND_CLASS,
  MESSAGE_CLASS,
  RAIL_CLASS,
  RESULT_CLASS,
  RESULT_FACTS_CLASS,
  RESULT_NAME_CLASS,
  RESULTS_CLASS,
} from './class-names.ts'
import { FilterOption } from './FilterOption.tsx'
import {
  chipsOf,
  countLine,
  FACETS,
  filterReducer,
  focusAfterRemoval,
  initialFilterState,
  isFilterOn,
  phaseOf,
  visibleItems,
} from './filters-model.ts'
import type { Chip } from './filters-model.ts'
import { StateKey } from './StateKey.tsx'

/**
 * Applied filters: a made-up catalogue of twelve items with a rail of check boxes (a category and a colour) and, above
 * the results, a row of removable chips that names every filter in force. Ticking a value adds its chip; pressing a chip
 * removes exactly that filter and unticks its check box in the same beat; Clear all is a separate control at the end of
 * the row. A count line in a polite live region says how many items show, so that a change of the list is told to a
 * screen reader, and the focus moves to a neighbour chip when one goes. A key under the results names the four states.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `applied-filters--catalogue`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the rail, the row of chips, the results and the key.
 *
 * @example
 * ```tsx
 * <AppliedFilters />
 * ```
 */
export default function AppliedFilters(): ReactElement {
  const [state, dispatch] = useReducer(
    filterReducer,
    undefined,
    initialFilterState,
  )
  const pageRef = useRef<HTMLDivElement>(null)
  const nextFocusId = useRef<string | null>(null)
  const chips = chipsOf(state.filters)
  const items = visibleItems(state.filters)

  // After a chip goes, the focus lands on a neighbour, or on the count line, and never falls to the document
  useEffect(() => {
    const id = nextFocusId.current
    // Most renders follow no removal
    if (id === null) {
      return
    }
    nextFocusId.current = null
    pageRef.current
      ?.querySelector<HTMLElement>(`[data-focus-id="${id}"]`)
      ?.focus()
  }, [state.filters])

  const remove = (chip: Chip): void => {
    nextFocusId.current = focusAfterRemoval(chips, chip.id)
    dispatch({
      type: 'remove',
      facet: chip.filter.facet,
      value: chip.filter.value,
    })
  }
  const clear = (): void => {
    nextFocusId.current = 'count'
    dispatch({ type: 'clear' })
  }

  return (
    <AppScreen>
      <PickerPage
        hideHeadWhenFramed
        lead="Tick values in the rail. Each one becomes a chip above the results, and a chip removes its own filter."
        title="Applied filters"
      >
        <div
          className={LAYOUT_CLASS}
          data-filter-phase={phaseOf(state)}
          ref={pageRef}
        >
          <div className={RAIL_CLASS}>
            {FACETS.map((facet) => (
              <fieldset key={facet.id}>
                <legend className={LEGEND_CLASS}>{facet.label}</legend>
                {facet.options.map((option) => (
                  <FilterOption
                    checked={isFilterOn(state.filters, facet.id, option)}
                    key={option}
                    onToggle={() => {
                      dispatch({
                        type: 'toggle',
                        facet: facet.id,
                        value: option,
                      })
                    }}
                    value={option}
                  />
                ))}
              </fieldset>
            ))}
          </div>
          <section aria-label="Results">
            <AppliedRow chips={chips} onClear={clear} onRemove={remove} />
            <p
              className={COUNT_CLASS}
              data-focus-id="count"
              role="status"
              tabIndex={-1}
            >
              {countLine(items.length)}
            </p>
            <p className={MESSAGE_CLASS}>{state.message}</p>
            {items.length === 0 ? (
              <div className={EMPTY_CLASS}>
                <p>
                  No item has both of these. Remove a chip to widen the list.
                </p>
                <button
                  className={CLEAR_ALL_CLASS}
                  onClick={clear}
                  type="button"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <ul className={RESULTS_CLASS}>
                {items.map((item) => (
                  <li className={RESULT_CLASS} key={item.name}>
                    <p className={RESULT_NAME_CLASS}>{item.name}</p>
                    <p className={RESULT_FACTS_CLASS}>
                      {item.category}, {item.colour}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <StateKey />
      </PickerPage>
    </AppScreen>
  )
}
