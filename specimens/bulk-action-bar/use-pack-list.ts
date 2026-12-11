import { useEffect, useReducer, useRef } from 'react'
import type { ActionDispatch, KeyboardEvent, RefObject } from 'react'

import { handFocus } from '../shared/hand-focus.ts'

import { initialPackState, keyIntentOf, packReducer } from './pack-model.ts'
import type { PackAction, PackState } from './pack-model.ts'
import { isFocusLost } from './use-bar-exit.ts'

/** What a bulk-selection variant gets from {@link usePackList}. */
interface PackList<Target extends HTMLElement = HTMLElement> {
  /** The list's state: what is shown, what is ticked, what the last move did. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: ActionDispatch<[action: PackAction]>
  /** How many packs are ticked. */
  readonly count: number
  /** The element the focus returns to when the bar or the swapped toolbar goes away from under it. */
  readonly returnFocusRef: RefObject<Target | null>
  /** The key handler of the section that holds the list: Escape puts away the question and then the selection, Ctrl or Command with A ticks every shown pack. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

/**
 * Holds a bulk-selection variant's list: its state, its reducer and the keys every variant shares. Escape puts away a
 * delete question first and the selection next, and does nothing while nothing is ticked, so that the specimen's frame
 * takes it. Ctrl or Command with A ticks every shown pack, except in a field where it selects the text. A selection that
 * is emptied while the focus fell to the page (a button of the bar went away) puts the focus on `returnFocusRef`.
 *
 * Every one of the five variants calls it once.
 *
 * @returns The state, the dispatcher, the count of ticked packs, the element the focus returns to and the key handler.
 *
 * @example
 * ```tsx
 * const { state, dispatch, onKeyDown } = usePackList()
 * ```
 */
export function usePackList<
  Target extends HTMLElement = HTMLElement,
>(): PackList<Target> {
  const [state, dispatch] = useReducer(packReducer, undefined, initialPackState)
  const returnFocusRef = useRef<Target>(null)
  const previousCount = useRef(0)
  const count = state.selectedIds.length
  // A bar that goes away with the focus on one of its buttons leaves the focus on nothing: it goes to the page's check box
  useEffect(() => {
    // The selection was emptied and the page's focus fell to the document, or sits in a bar that is leaving
    if (previousCount.current > 0 && count === 0 && isFocusLost()) {
      // With no scroll: a tall list that took the focus was scrolled into view, the page with it (#657)
      handFocus(returnFocusRef.current, { preventScroll: true })
    }
    previousCount.current = count
  }, [count])
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const isField = event.target instanceof HTMLInputElement
    const intent = keyIntentOf(
      event.key,
      { shift: event.shiftKey, command: event.ctrlKey || event.metaKey },
      [],
      null,
    )
    // Ctrl or Command with A ticks every shown pack, but selects the text in a field
    if (intent?.kind === 'all' && !isField) {
      event.preventDefault()
      dispatch({ type: 'scope', scope: { kind: 'visible' } })
      return
    }
    // With nothing ticked there is nothing for Escape to put away, and the specimen's frame takes it
    if (intent?.kind === 'clear' && count > 0) {
      event.preventDefault()
      dispatch({ type: state.isConfirmingDelete ? 'cancelDelete' : 'clear' })
    }
  }
  return { state, dispatch, count, returnFocusRef, onKeyDown }
}
