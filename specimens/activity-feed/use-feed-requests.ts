import { useEffect } from 'react'
import type { Dispatch } from 'react'

import { LOAD_MS } from './feed-model.ts'
import type { FeedAction, PendingRequest } from './feed-model.ts'

/**
 * Settles a pending load after its time: while a request is on its way it holds one timer, and the timer tells the feed's
 * reducer that the request has ended. Nothing is fetched; the wait is what a real request would take.
 *
 * The specimen calls it on every draw with the model's `pending`; a request that is replaced or that unmounts clears
 * its timer, and the reducer ignores a timer that ends late for an older request.
 *
 * @param pending - The load that is on its way, or `null`.
 * @param dispatch - The reducer's dispatch.
 *
 * @example
 * ```tsx
 * useFeedRequests(state.pending, dispatch)
 * ```
 */
export function useFeedRequests(
  pending: PendingRequest | null,
  dispatch: Dispatch<FeedAction>,
): void {
  useEffect(() => {
    // With no request on its way there is no timer to start
    if (pending === null) {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'settle', requestId: pending.id })
    }, LOAD_MS[pending.kind])
    return (): void => {
      clearTimeout(timer)
    }
  }, [pending, dispatch])
}
