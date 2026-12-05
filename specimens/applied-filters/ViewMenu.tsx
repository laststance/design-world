import { Popover } from '@base-ui/react/popover'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import { FilterPopup } from './ChoiceGroup.tsx'
import { BUTTON_CLASS } from './filter-class-names.ts'
import { categoryLabelOf, PERIOD_LABELS, winsIn } from './filter-model.ts'
import { VIEW_MENU_STATES } from './filter-states.tsx'
import { DonePanel, FilterPage, useFilters } from './FilterParts.tsx'

/**
 * Applied filters, Single view menu: the whole filter is one quiet button, View, that says in words what is in force
 * ("View: This month · Garden"). It opens a popover with the periods, the categories, a line that says how many wins match
 * before the popover closes, a Show all button that takes every filter away, and Done. Nothing stands in the list's header
 * while the popover is shut, which keeps it calm; the cost is that the most asked period takes two presses. The count of
 * wins in the heading is a live line.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `applied-filters--view-menu`. The
 * state a specimen starts in makes no difference to the list, so it takes no props.
 *
 * @returns The page with the done list, the View button and the key of states.
 *
 * @example
 * ```tsx
 * <ViewMenu />
 * ```
 */
export default function ViewMenu(): ReactElement {
  const { state, jobs, setPeriod, setCategory, clear } = useFilters()
  const summary = `${PERIOD_LABELS[state.period]} · ${categoryLabelOf(state.category)}`
  return (
    <AppScreen>
      <FilterPage
        lead="One button holds the whole filter. Open it, choose a period and a category, and read how many wins match before you close it."
        states={VIEW_MENU_STATES}
        title="Done list"
      >
        <DonePanel
          clearLabel="Show all"
          jobs={jobs}
          onClear={clear}
          toolbar={
            <div>
              <Popover.Root>
                <Popover.Trigger
                  aria-label={`View: ${summary}`}
                  className={`${BUTTON_CLASS} min-w-0 justify-between`}
                >
                  <span className="text-neutral-300">View:</span>
                  <span className="truncate">{summary}</span>
                  <ChevronDownIcon />
                </Popover.Trigger>
                <FilterPopup
                  setCategory={setCategory}
                  setPeriod={setPeriod}
                  state={state}
                  title="View"
                >
                  <p className="text-sm text-neutral-300">
                    {winsIn(jobs.length)} match
                    {jobs.length === 1 ? 'es' : ''}
                  </p>
                  <div className="flex justify-between gap-2">
                    <button
                      className={QUIET_BUTTON_CLASS}
                      onClick={clear}
                      type="button"
                    >
                      Show all
                    </button>
                    <Popover.Close className={QUIET_BUTTON_CLASS}>
                      Done
                    </Popover.Close>
                  </div>
                </FilterPopup>
              </Popover.Root>
            </div>
          }
        />
      </FilterPage>
    </AppScreen>
  )
}
