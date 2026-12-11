import { useEffect, useReducer, useRef } from 'react'
import type { Dispatch, RefObject } from 'react'
import { flushSync } from 'react-dom'

import { handFocus } from '../shared/hand-focus.ts'

import { initialTableState, isFiltering, tableReducer } from './table-model.ts'
import type { TableAction, TableState } from './table-model.ts'

/** How long a reload takes: long enough to see the skeleton, short enough not to hold up a reader. */
const LOAD_MS = 900

/** What {@link useDataTable} gives the specimen. */
interface DataTable {
  readonly state: TableState
  readonly dispatch: Dispatch<TableAction>
  /** The search box, which takes the focus back when "Clear filters" has taken itself away. */
  readonly searchRef: RefObject<HTMLInputElement | null>
  /** The region that holds the table, which takes the focus back when the button that held it has gone. */
  readonly regionRef: RefObject<HTMLDivElement | null>
  /** Clears the filters and puts the focus in the search box, where the next word goes. */
  readonly clearFilters: () => void
  /** Marks the selected files as Published and puts the focus on the table, since the bar that held it is gone. */
  readonly publishSelected: () => void
  /** Clears the selection and puts the focus on the table, since the bar that held it is gone. */
  readonly clearSelection: () => void
  /** Starts a load from the error state and puts the focus on the table, since the message that held it is gone. */
  readonly retry: () => void
}

/**
 * Holds the table's state: the reducer, the timer that ends a load, and the three actions that remove the control that
 * was pressed and so have to say where the focus goes. A button that vanishes under the focus drops it on the page,
 * where a keyboard reader loses their place.
 *
 * The specimen calls it once.
 *
 * @returns The state, `dispatch`, the two refs and the four actions that move the focus.
 *
 * @example
 * ```tsx
 * const table = useDataTable()
 * ```
 */
export function useDataTable(): DataTable {
  const [state, dispatch] = useReducer(
    tableReducer,
    undefined,
    initialTableState,
  )
  const searchRef = useRef<HTMLInputElement>(null)
  const regionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Only a load under way has an end to wait for
    if (state.load !== 'loading') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'loaded' })
    }, LOAD_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.load])

  /**
   * Runs an action, draws its result at once, and puts the focus on a target.
   *
   * @param action - What happens to the table.
   * @param target - The element that takes the focus.
   */
  const actThenFocus = (
    action: TableAction,
    target: RefObject<HTMLElement | null>,
  ): void => {
    flushSync(() => {
      dispatch(action)
    })
    // The target takes the focus where it stands: the table's region scrolled into view moved the page 183 to 340px
    // under the pointer (#657)
    handFocus(target.current, { preventScroll: true })
  }

  return {
    state,
    dispatch,
    searchRef,
    regionRef,
    clearFilters: (): void => {
      // "Clear filters" with no filter on has nothing to clear, so the focus stays where it is
      if (isFiltering(state)) {
        actThenFocus({ type: 'clear-filters' }, searchRef)
      }
    },
    publishSelected: (): void => {
      actThenFocus({ type: 'publish-selected' }, regionRef)
    },
    clearSelection: (): void => {
      actThenFocus({ type: 'clear-selection' }, regionRef)
    },
    retry: (): void => {
      actThenFocus({ type: 'reload' }, regionRef)
    },
  }
}
