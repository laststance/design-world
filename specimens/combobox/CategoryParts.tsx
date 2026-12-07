import { useReducer } from 'react'
import type { ActionDispatch, ReactElement, ReactNode } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { PickerPage } from '../shared/PickerPage.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { JOURNAL_BAR_CLASS, JOURNAL_CLASS } from './category-class-names.ts'
import {
  activeCategoryOf,
  categoryReducer,
  entriesIn,
  initialCategoryState,
} from './category-model.ts'
import type { CategoryAction, CategoryState } from './category-model.ts'
import { CATEGORY_STATES_INTRO } from './category-states.tsx'

/** What a category variant gets from {@link useCategories}. */
interface Categories {
  /** The categories and which one is active. */
  readonly state: CategoryState
  /** Moves the categories on. */
  readonly dispatch: ActionDispatch<[action: CategoryAction]>
}

/**
 * Holds a category variant's state and its reducer.
 *
 * Both variants call it once.
 *
 * @returns The state and the dispatcher.
 *
 * @example
 * ```tsx
 * const { state, dispatch } = useCategories()
 * ```
 */
export function useCategories(): Categories {
  const [state, dispatch] = useReducer(
    categoryReducer,
    undefined,
    initialCategoryState,
  )
  return { state, dispatch }
}

/** What {@link JournalPage} lays out. */
interface JournalPageProps {
  /** The page's one `h1`. */
  readonly title: string
  /** The sentence under the title: what to try. */
  readonly lead: string
  /** The named states of the variant. */
  readonly states: readonly NamedState[]
  /** The categories and which one is active. */
  readonly state: CategoryState
  /** Moves the categories on. */
  readonly dispatch: ActionDispatch<[action: CategoryAction]>
  /** The category control: the combobox or the picker. */
  readonly control: ReactNode
  /** What stands beside the panel, such as the manager's dialog; nothing by default. */
  readonly children?: ReactNode
}

/**
 * The page of a category variant: the title, the sentence, a made-up journal panel and the key of named states, inside the
 * fake application's main area that the variant opens with the shared screen. The panel holds a place to write, and a bar
 * at its foot with the category control and an Add entry button that adds an entry to the active category, so that what
 * a category is for can be seen. A live line says what the last move did.
 *
 * Both category variants render it once.
 *
 * @param props - The title, the sentence, the states, the categories, the dispatcher, the control and the extras.
 * @returns The page's content.
 *
 * @example
 * ```tsx
 * <JournalPage control={<Picker />} dispatch={dispatch} lead="Try it." state={state} states={STATES} title="Daybook" />
 * ```
 */
export function JournalPage({
  title,
  lead,
  states,
  state,
  dispatch,
  control,
  children,
}: JournalPageProps): ReactElement {
  const active = activeCategoryOf(state)
  return (
    <PickerPage lead={lead} title={title}>
      <section aria-label="Journal" className={`${JOURNAL_CLASS} max-w-xl`}>
        <p className="text-lg text-neutral-300">What did you do today?</p>
        <div className={JOURNAL_BAR_CLASS}>
          {control}
          <button
            className={QUIET_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'addEntry' })
            }}
            type="button"
          >
            Add entry
          </button>
          <p className="text-sm text-neutral-300 tabular-nums">
            {active.name}: {entriesIn(active.count)}
          </p>
        </div>
        {children}
      </section>
      <div className="flex max-w-xl flex-wrap items-center justify-between gap-2">
        <p
          className="min-h-5 text-sm text-neutral-300 tabular-nums"
          role="status"
        >
          {state.message}
        </p>
        <button
          className={QUIET_BUTTON_CLASS}
          onClick={() => {
            dispatch({ type: 'reset' })
          }}
          type="button"
        >
          Reset the categories
        </button>
      </div>
      <StateKeyList intro={CATEGORY_STATES_INTRO} states={states} />
    </PickerPage>
  )
}
