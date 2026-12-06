import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { NextLevelIcon, PreviousLevelIcon } from '../shared/popup-icons.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  ARROW_CLASS,
  BUTTON_CLASS,
  ICON_FIRST_BUTTON_CLASS,
  NAVIGATOR_LABEL_CLASS,
  STEPPER_CLASS,
  TOOLBAR_CLASS,
} from './filter-class-names.ts'
import {
  jobsIn,
  navigatorLabelOf,
  rangeOfNavigator,
  stepNavigator,
  TODAY,
} from './filter-model.ts'
import type { NavigatorState } from './filter-model.ts'
import { PERIOD_NAVIGATOR_STATES } from './filter-states.tsx'
import { CategorySelect, DonePanel, FilterPage } from './FilterParts.tsx'

/** The span choices of the navigator. */
const SPANS: readonly {
  readonly value: 'week' | 'month'
  readonly label: string
}[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

/** The look the navigator starts in and Reset returns to: this month, the Garden category. */
const STARTING_NAVIGATOR: NavigatorState = {
  span: 'month',
  anchor: TODAY,
  category: 'garden',
}

/**
 * Applied filters, Period navigator: the period is browsed rather than picked. Two arrows step to the week or month before
 * or after the one shown, whose name stands between them ("December 2026"), a Week and Month choice changes the step
 * while keeping the day the view is anchored on, a category select narrows the jobs, Today returns to the week or month
 * that holds today, and Reset returns to the starting look. A week runs Monday to Sunday and each range is half-open, so
 * a job on the last day is in and one on the next day is out. A period with nothing in it leaves a dashed box with a way
 * back to today. The count of wins in the heading is a live line. The name between the arrows has one width for every
 * month and week, so that pressing Next again and again keeps the button under the pointer.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `applied-filters--period-navigator`.
 * The state a specimen starts in makes no difference to the list, so it takes no props.
 *
 * @returns The page with the done list, the navigator and the key of states.
 *
 * @example
 * ```tsx
 * <PeriodNavigator />
 * ```
 */
export default function PeriodNavigator(): ReactElement {
  const [state, setState] = useState<NavigatorState>(STARTING_NAVIGATOR)
  const jobs = jobsIn(rangeOfNavigator(state), state.category)
  return (
    <AppScreen>
      <FilterPage
        lead="Step back through the weeks or months with the arrows, switch between Week and Month, and press Today to come back."
        states={PERIOD_NAVIGATOR_STATES}
        title="Done list"
      >
        <DonePanel
          clearLabel="Back to today"
          jobs={jobs}
          onClear={() => {
            setState(stepNavigator(state, 0))
          }}
          toolbar={
            <div aria-label="Filters" className={TOOLBAR_CLASS} role="group">
              <div className={STEPPER_CLASS}>
                <button
                  aria-label={
                    state.span === 'week' ? 'Previous week' : 'Previous month'
                  }
                  className={ARROW_CLASS}
                  onClick={() => {
                    setState(stepNavigator(state, -1))
                  }}
                  type="button"
                >
                  <PreviousLevelIcon className="size-4" />
                </button>
                <span className={NAVIGATOR_LABEL_CLASS}>
                  {navigatorLabelOf(state)}
                </span>
                <button
                  aria-label={
                    state.span === 'week' ? 'Next week' : 'Next month'
                  }
                  className={ARROW_CLASS}
                  onClick={() => {
                    setState(stepNavigator(state, 1))
                  }}
                  type="button"
                >
                  <NextLevelIcon className="size-4" />
                </button>
              </div>
              <RadioRow
                choices={SPANS}
                label="Step by"
                onChange={(span) => {
                  setState({ ...state, span })
                }}
                value={state.span}
              />
              <CategorySelect
                onChange={(category) => {
                  setState({ ...state, category })
                }}
                value={state.category}
              />
              <button
                className={BUTTON_CLASS}
                onClick={() => {
                  setState(stepNavigator(state, 0))
                }}
                type="button"
              >
                Today
              </button>
              <button
                aria-label="Reset the view"
                className={ICON_FIRST_BUTTON_CLASS}
                onClick={() => {
                  setState(STARTING_NAVIGATOR)
                }}
                type="button"
              >
                <ResetIcon />
                Reset
              </button>
            </div>
          }
        />
      </FilterPage>
    </AppScreen>
  )
}

/**
 * The turn-back arrow of the Reset button: drawn, not typed as a character, because the page's face lacks the character and
 * a machine draws it in its own face at its own width, which moves what stands beside it.
 *
 * @returns The icon, hidden from assistive technology, since the button's own words say what it does.
 */
function ResetIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <path d="M4 12a8 8 0 1 0 2.6-5.9" />
      <path d="M4 4v5h5" />
    </svg>
  )
}
