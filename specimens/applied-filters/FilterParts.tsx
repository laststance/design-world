import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import {
  NATIVE_SELECT_ARROW_STYLE,
  NATIVE_SELECT_CLASS,
} from '../shared/native-select.ts'
import { PickerPage } from '../shared/PickerPage.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CATEGORY_DOT_CLASS,
  CLEAR_CLASS,
  COUNT_CLASS,
  DAY_CLASS,
  DOT_SHAPE_CLASS,
  EMPTY_CLASS,
  JOB_CLASS,
  PANEL_CLASS,
  SELECT_CLASS,
  TIME_CLASS,
} from './filter-class-names.ts'
import {
  activeCountOf,
  CATEGORIES,
  dayLabelOf,
  jobsOf,
  winsIn,
} from './filter-model.ts'
import type {
  CategoryChoice,
  CategoryId,
  FilterState,
  Job,
  PeriodId,
} from './filter-model.ts'
import { FILTER_STATES_INTRO } from './filter-states.tsx'

/** What a filter variant gets from {@link useFilters}. */
interface Filters {
  /** The period and the category in force. */
  readonly state: FilterState
  /** The jobs that match them, newest first. */
  readonly jobs: readonly Job[]
  /** How many of the two are narrowing the list. */
  readonly activeCount: number
  /** Puts a period in force. */
  readonly setPeriod: (period: PeriodId) => void
  /** Puts a category in force. */
  readonly setCategory: (category: CategoryChoice) => void
  /** Takes every filter away: All periods, all categories. */
  readonly clear: () => void
}

/** The look the variants start in: This month, and the Garden category. */
const STARTING_FILTER: FilterState = { period: 'month', category: 'garden' }

/**
 * Holds a filter variant's period and category, and the jobs they show.
 *
 * Four of the five variants call it once; the period navigator keeps its own state.
 *
 * @returns The state, the jobs, the count of filters in force and the three ways to change them.
 *
 * @example
 * ```tsx
 * const { state, jobs, setPeriod } = useFilters()
 * ```
 */
export function useFilters(): Filters {
  const [state, setState] = useState<FilterState>(STARTING_FILTER)
  return {
    state,
    jobs: jobsOf(state),
    activeCount: activeCountOf(state),
    setPeriod: (period): void => {
      setState({ ...state, period })
    },
    setCategory: (category): void => {
      setState({ ...state, category })
    },
    clear: (): void => {
      setState({ period: 'all', category: 'all' })
    },
  }
}

/** What {@link CategoryDot} draws. */
interface CategoryDotProps {
  /** The category whose colour the dot takes. */
  readonly category: CategoryId
}

/**
 * The dot beside a category's name. It is decoration: the name stands beside it, so it is hidden from assistive technology.
 *
 * Every variant's rows and some of its controls draw it.
 *
 * @param props - The category.
 * @returns The dot.
 *
 * @example
 * ```tsx
 * <CategoryDot category="garden" />
 * ```
 */
export function CategoryDot({ category }: CategoryDotProps): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={`${DOT_SHAPE_CLASS} ${CATEGORY_DOT_CLASS[category]}`}
    />
  )
}

/** What {@link CategorySelect} draws. */
interface CategorySelectProps {
  /** The category in force. */
  readonly value: CategoryChoice
  /** Called when the reader picks another. */
  readonly onChange: (category: CategoryChoice) => void
  /** The accessible name of the select. */
  readonly label?: string
  /** The classes of the select; the bordered select by default. */
  readonly className?: string
}

/**
 * The category select: a native select with All categories and the four categories, so that every browser's own picker,
 * keyboard handling and touch behaviour are kept.
 *
 * The preset bar, the navigator and the two-selects variant draw it.
 *
 * @param props - The category in force, the change handler, the name and the classes.
 * @returns The select.
 *
 * @example
 * ```tsx
 * <CategorySelect onChange={setCategory} value="all" />
 * ```
 */
export function CategorySelect({
  value,
  onChange,
  label = 'Category',
  className = SELECT_CLASS,
}: CategorySelectProps): ReactElement {
  return (
    <select
      aria-label={label}
      className={`${className} ${NATIVE_SELECT_CLASS}`}
      onChange={(event) => {
        const choice = CATEGORIES.find(
          (category) => category.id === event.target.value,
        )
        onChange(choice?.id ?? 'all')
      }}
      style={NATIVE_SELECT_ARROW_STYLE}
      value={value}
    >
      <option value="all">All categories</option>
      {CATEGORIES.map((category) => (
        <option key={category.id} value={category.id}>
          {category.label}
        </option>
      ))}
    </select>
  )
}

/** What {@link ClearFilters} draws. */
interface ClearFiltersProps {
  /** Called when the reader presses it. */
  readonly onClear: () => void
  /** The words of the button. */
  readonly label?: string
}

/**
 * The text button that takes every filter away. A variant draws it only while a filter is in force.
 *
 * @param props - The handler and the words.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <ClearFilters onClear={clear} />
 * ```
 */
export function ClearFilters({
  onClear,
  label = 'Clear',
}: ClearFiltersProps): ReactElement {
  return (
    <button className={CLEAR_CLASS} onClick={onClear} type="button">
      {label}
    </button>
  )
}

/**
 * Groups jobs by the day they were finished, newest day first.
 *
 * @param jobs - The jobs, newest first.
 * @returns The days with their jobs, in order.
 */
function groupedByDay(
  jobs: readonly Job[],
): readonly { readonly day: string; readonly jobs: readonly Job[] }[] {
  const days = [...new Set(jobs.map((job) => job.doneOn))]
  return days.map((day) => ({
    day,
    jobs: jobs.filter((job) => job.doneOn === day),
  }))
}

/** What {@link DonePanel} draws. */
interface DonePanelProps {
  /** The jobs to list, newest first. */
  readonly jobs: readonly Job[]
  /** The filters: a toolbar, with its chips if the variant has them. */
  readonly toolbar: ReactNode
  /** Called by the button of the empty state that takes the filters away. */
  readonly onClear: () => void
  /** The words of that button. */
  readonly clearLabel?: string
}

/**
 * The panel of a made-up done list: a heading with the count of wins in a live line (so that each change of the filters is
 * heard, not only seen), the variant's filters, and the jobs grouped by day. A filter that matches nothing leaves a dashed
 * box that says so and offers the way out.
 *
 * Every variant renders it once.
 *
 * @param props - The jobs, the toolbar, the handler of the empty state's button and its words.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <DonePanel jobs={jobs} onClear={clear} toolbar={<Bar />} />
 * ```
 */
export function DonePanel({
  jobs,
  toolbar,
  onClear,
  clearLabel = 'Clear filters',
}: DonePanelProps): ReactElement {
  return (
    <section aria-label="Done list" className={PANEL_CLASS}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-neutral-50">Done list</h2>
          <p className="text-sm text-balance text-neutral-300">
            Your finished jobs, newest first
          </p>
        </div>
        <p className={COUNT_CLASS} role="status">
          {winsIn(jobs.length)}
        </p>
      </header>
      {toolbar}
      {jobs.length === 0 ? (
        <div className={EMPTY_CLASS}>
          <p>Nothing was finished in this view.</p>
          <button className={CLEAR_CLASS} onClick={onClear} type="button">
            {clearLabel}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {groupedByDay(jobs).map((group) => (
            <section aria-label={dayLabelOf(group.day)} key={group.day}>
              <h3 className={DAY_CLASS}>{dayLabelOf(group.day)}</h3>
              <ul className="mt-2 flex flex-col gap-2">
                {group.jobs.map((job) => (
                  <li className={JOB_CLASS} key={job.id}>
                    {/* A drawn check, never a typed one: the machine's own face draws the character at its own width, which moved the words after it */}
                    <CheckIcon className="size-4 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm text-neutral-50">
                        {job.title}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-neutral-300">
                        <CategoryDot category={job.category} />
                        {
                          CATEGORIES.find(
                            (category) => category.id === job.category,
                          )?.label
                        }
                      </span>
                    </span>
                    <span className={TIME_CLASS}>{job.doneAt}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}

/** What {@link FilterPage} lays out. */
interface FilterPageProps {
  /** The page's one `h1`. */
  readonly title: string
  /** The sentence under the title: what to try. */
  readonly lead: string
  /** The named states of the variant. */
  readonly states: readonly NamedState[]
  /** The done list with its filters. */
  readonly children: ReactNode
}

/**
 * The page of a filter variant: the title, the sentence, the done list and the key of named states, inside the fake
 * application's main area that the variant opens with the shared screen.
 *
 * Every one of the five variants renders it once.
 *
 * @param props - The title, the sentence, the states and the list.
 * @returns The page's content.
 *
 * @example
 * ```tsx
 * <FilterPage lead="Try it." states={STATES} title="Done list">{panel}</FilterPage>
 * ```
 */
export function FilterPage({
  title,
  lead,
  states,
  children,
}: FilterPageProps): ReactElement {
  return (
    <PickerPage lead={lead} title={title}>
      {children}
      <StateKeyList intro={FILTER_STATES_INTRO} states={states} />
    </PickerPage>
  )
}
