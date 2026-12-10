import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import {
  NATIVE_SELECT_ARROW_STYLE,
  NATIVE_SELECT_CLASS,
} from '../shared/native-select.ts'

import {
  LABELLED_CLASS,
  LABELLED_SELECT_CLASS,
  TOOLBAR_CLASS,
} from './filter-class-names.ts'
import { PERIOD_LABELS, PERIODS } from './filter-model.ts'
import { DUAL_SELECTS_STATES } from './filter-states.tsx'
import {
  CategorySelect,
  ClearFilters,
  DonePanel,
  FilterPage,
  useFilters,
} from './FilterParts.tsx'

/**
 * Applied filters, Two labelled selects: two controls of the same shape, Period and Category, each with its name written
 * in the control and its current value always in sight. Every period is in the Period list (All, This week, This month,
 * This year, Last 30 days), so a change of period costs two presses where the preset bar costs one, and every list is the
 * browser's own select, with its keyboard and touch behaviour. Clear appears only while a filter is in force, and goes with
 * the filters it takes away: the focus goes to the Period select, the first field it cleared. The count of wins in the
 * heading is a live line.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `applied-filters--two-selects`. The
 * state a specimen starts in makes no difference to the list, so it takes no props.
 *
 * @returns The page with the done list, the two selects and the key of states.
 *
 * @example
 * ```tsx
 * <DualSelects />
 * ```
 */
export default function DualSelects(): ReactElement {
  const { state, jobs, activeCount, setPeriod, setCategory, clear } =
    useFilters()
  const periodRef = useRef<HTMLSelectElement>(null)
  return (
    <AppScreen>
      <FilterPage
        lead="Two selects that name themselves: change the period, change the category, and read the count above the list."
        states={DUAL_SELECTS_STATES}
        title="Done list"
      >
        <DonePanel
          jobs={jobs}
          onClear={clear}
          toolbar={
            <div aria-label="Filters" className={TOOLBAR_CLASS} role="group">
              <label className={LABELLED_CLASS}>
                Period
                <select
                  aria-label="Period"
                  className={`${LABELLED_SELECT_CLASS} ${NATIVE_SELECT_CLASS}`}
                  onChange={(event) => {
                    const period = PERIODS.find(
                      (candidate) => candidate === event.target.value,
                    )
                    setPeriod(period ?? 'all')
                  }}
                  ref={periodRef}
                  style={NATIVE_SELECT_ARROW_STYLE}
                  value={state.period}
                >
                  {PERIODS.map((period) => (
                    <option key={period} value={period}>
                      {PERIOD_LABELS[period]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABELLED_CLASS}>
                Category
                <CategorySelect
                  className={LABELLED_SELECT_CLASS}
                  label="Category"
                  onChange={setCategory}
                  value={state.category}
                />
              </label>
              {activeCount > 0 ? (
                <ClearFilters
                  onClear={() => {
                    clear()
                    // Clear goes with the filters: the focus goes to the first field it cleared, never to the page body,
                    // with the keyboard's ring only after a key
                    handFocus(periodRef.current)
                  }}
                />
              ) : null}
            </div>
          }
        />
      </FilterPage>
    </AppScreen>
  )
}
