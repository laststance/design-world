import { useEffect, useReducer } from 'react'
import type { ActionDispatch } from 'react'

import {
  LOAD_MS,
  cascaderReducer,
  initialCascaderState,
} from './cascader-model.ts'
import type { CascaderAction, CascaderState } from './cascader-model.ts'

/**
 * Holds the cascader's state and brings in a branch that arrives later: while one is on its way, a timer ends the wait
 * after {@link LOAD_MS} and dispatches that the list has come.
 *
 * Both layouts of the cascader call it once, in their specimen component.
 *
 * @returns The state and the function that moves it on.
 *
 * @example
 * ```tsx
 * const { state, dispatch } = useCascader()
 * ```
 */
export function useCascader(): {
  readonly state: CascaderState
  readonly dispatch: ActionDispatch<[action: CascaderAction]>
} {
  const [state, dispatch] = useReducer(
    cascaderReducer,
    undefined,
    initialCascaderState,
  )
  const { loadingId } = state
  // A branch on its way arrives after a wait, and the timer is put away when a close comes first
  useEffect(() => {
    // With nothing on its way there is no timer to start
    if (loadingId === null) {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'loaded', id: loadingId })
    }, LOAD_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [loadingId])
  return { state, dispatch }
}
