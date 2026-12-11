import { Popover } from '@base-ui/react/popover'
import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { handFocus } from '../shared/hand-focus.ts'

import { FilterPopup } from './ChoiceGroup.tsx'
import {
  BADGE_CLASS,
  BUTTON_CLASS,
  CHIP_CLASS,
  CHIP_REMOVE_CLASS,
  TOOLBAR_CLASS,
} from './filter-class-names.ts'
import { categoryLabelOf, PERIOD_LABELS } from './filter-model.ts'
import { FILTER_CHIPS_STATES } from './filter-states.tsx'
import {
  CategoryDot,
  ClearFilters,
  DonePanel,
  FilterPage,
  useFilters,
} from './FilterParts.tsx'

/**
 * Applied filters, Filter chips: one Filter button, with the count of filters in force on it, opens a popover where the
 * period and the category are chosen. What is chosen stays in sight after the popover closes, as a row of removable
 * chips ("Completed: This month", the category with its dot), each with a Remove button that names what it removes and a
 * 44 px target. Removing a chip takes that one filter away and puts the focus on the Filter button, and Clear all takes
 * every chip away, itself with them, and puts the focus there too. The count of wins in the heading is a live line, and
 * the popover never outgrows the window.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `applied-filters--filter-chips`. The
 * state a specimen starts in makes no difference to the list, so it takes no props.
 *
 * @returns The page with the done list, the Filter button, the chips and the key of states.
 *
 * @example
 * ```tsx
 * <FilterChips />
 * ```
 */
export default function FilterChips(): ReactElement {
  const { state, jobs, activeCount, setPeriod, setCategory, clear } =
    useFilters()
  const triggerRef = useRef<HTMLButtonElement>(null)
  /**
   * Takes one filter or every filter away and puts the focus on the Filter button, which is still there when the chip,
   * or Clear all, is gone, with the keyboard's ring only after a key.
   *
   * @param remove - The change that takes the filters away.
   */
  const removeAndFocusFilter = (remove: () => void): void => {
    remove()
    handFocus(triggerRef.current)
  }
  return (
    <AppScreen>
      <FilterPage
        lead="Open Filter to choose, then remove a chip to take its filter away. Clear all takes every chip away."
        states={FILTER_CHIPS_STATES}
        title="Done list"
      >
        <DonePanel
          jobs={jobs}
          onClear={clear}
          toolbar={
            <div className="flex flex-col gap-2">
              <div className={TOOLBAR_CLASS}>
                <Popover.Root>
                  <Popover.Trigger className={BUTTON_CLASS} ref={triggerRef}>
                    {/* The name is the words the button shows, then one more word: "Filter 2 applied" */}
                    Filter <span className={BADGE_CLASS}>{activeCount}</span>
                    <span className="sr-only"> applied</span>
                  </Popover.Trigger>
                  <FilterPopup
                    setCategory={setCategory}
                    setPeriod={setPeriod}
                    state={state}
                    title="Filter the done list"
                  >
                    <Popover.Close className={`${QUIET_BUTTON_CLASS} self-end`}>
                      Done
                    </Popover.Close>
                  </FilterPopup>
                </Popover.Root>
                {activeCount > 0 ? (
                  <ClearFilters
                    label="Clear all"
                    onClear={() => {
                      removeAndFocusFilter(clear)
                    }}
                  />
                ) : null}
              </div>
              <ul aria-label="Applied filters" className={TOOLBAR_CLASS}>
                {state.period === 'all' ? null : (
                  <li className={CHIP_CLASS}>
                    Completed: {PERIOD_LABELS[state.period]}
                    <button
                      aria-label={`Remove filter: Completed: ${PERIOD_LABELS[state.period]}`}
                      className={CHIP_REMOVE_CLASS}
                      onClick={() => {
                        removeAndFocusFilter(() => {
                          setPeriod('all')
                        })
                      }}
                      type="button"
                    >
                      <span aria-hidden="true">✕</span>
                    </button>
                  </li>
                )}
                {state.category === 'all' ? null : (
                  <li className={CHIP_CLASS}>
                    <CategoryDot category={state.category} />
                    {categoryLabelOf(state.category)}
                    <button
                      aria-label={`Remove filter: ${categoryLabelOf(state.category)}`}
                      className={CHIP_REMOVE_CLASS}
                      onClick={() => {
                        removeAndFocusFilter(() => {
                          setCategory('all')
                        })
                      }}
                      type="button"
                    >
                      <span aria-hidden="true">✕</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          }
        />
      </FilterPage>
    </AppScreen>
  )
}
