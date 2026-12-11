import { useEffect } from 'react'
import type { Dispatch } from 'react'

import { SEARCH_DELAY_MS } from './search-state.ts'
import type { SearchAction } from './search-state.ts'

/**
 * Says why the query line cannot be read once the line has held still for {@link SEARCH_DELAY_MS}, as the results'
 * live region waits for a search to settle: each change of the line starts the wait again, so that a reader who types a
 * bracket or a quote hears nothing until the line rests, and hears the reason once if it still cannot be read (#543).
 *
 * The specimen calls it on every render with the line and whether a reason waits to be said.
 *
 * @param line - The line's text, whose every change starts the wait again.
 * @param isReasonWaiting - Whether the line cannot be read and its hint does not say so yet.
 * @param dispatch - The specimen's dispatch, which receives the `line-still` action.
 *
 * @example
 * ```tsx
 * useLineStill(state.line, state.lineError !== state.lineErrorSaid, dispatch)
 * ```
 */
export function useLineStill(
  line: string,
  isReasonWaiting: boolean,
  dispatch: Dispatch<SearchAction>,
): void {
  useEffect(() => {
    // Nothing to say: the line can be read, or its hint says why already
    if (!isReasonWaiting) {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'line-still' })
    }, SEARCH_DELAY_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [line, isReasonWaiting, dispatch])
}
