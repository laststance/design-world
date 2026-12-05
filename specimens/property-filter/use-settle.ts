import { useEffect } from 'react'
import type { Dispatch } from 'react'

import { SEARCH_DELAY_MS } from './search-state.ts'
import type { SearchAction } from './search-state.ts'

/**
 * Lets a search settle once the form has held still: the debounce of the live region and the short wait the results
 * show. Each change of the form starts the wait again, so that a person who is typing gets one sentence at the end and
 * not one for each key.
 *
 * The specimen calls it on every render with the key of the form's search and the key of the one that settled.
 *
 * @param key - The key of the search the form asks for now.
 * @param settled - The key of the search whose results are shown.
 * @param dispatch - The specimen's dispatch, which receives the `settled` action.
 *
 * @example
 * ```tsx
 * useSettle(keyOf(state.form), state.settled, dispatch)
 * ```
 */
export function useSettle(
  key: string,
  settled: string,
  dispatch: Dispatch<SearchAction>,
): void {
  useEffect(() => {
    // A search that has settled has nothing to wait for
    if (key === settled) {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'settled', key })
    }, SEARCH_DELAY_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [key, settled, dispatch])
}
