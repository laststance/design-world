import { useEffect, useRef } from 'react'
import type { ActionDispatch } from 'react'

import { handFocus } from '../shared/hand-focus.ts'

import { chordOfEvent } from './chord.ts'
import type { MnemonicAction, MnemonicState } from './mnemonic-model.ts'

/**
 * Listens to the physical keyboard for the editor: a letter (with or without Alt) is sent to the reducer, Escape closes
 * the menu, and when a key makes an item hold the highlight, the focus goes to that item, so that Enter runs it. A key
 * that closes the menu the focus stands in (a letter that runs an item, Escape) hands the focus to the menu's name in
 * the bar, never to the page body, as the item's own press does (issue #626). A press of an on-screen key moves no
 * focus, so a finger that taps a key finds the keys where it left them.
 *
 * The specimen calls it once. It listens on the window of the specimen's own document, which holds nothing but the
 * specimen, and stops when the page goes away.
 *
 * @param state - The editor's state, whose highlight the focus follows.
 * @param dispatch - Sends what the keyboard did to the reducer.
 *
 * @example
 * ```tsx
 * useMnemonicKeys(state, dispatch)
 * ```
 */
export function useMnemonicKeys(
  state: MnemonicState,
  dispatch: ActionDispatch<[action: MnemonicAction]>,
): void {
  /** Whether the latest state change came from the physical keyboard, which is the only one the focus follows. */
  const isFromKeyboard = useRef(false)
  /** The element that held the focus when the latest physical key came: an item of the open menu, or anything else. */
  const focusAtKey = useRef<Element | null>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      // A held key repeats, and a repeat would run the cycling away
      if (event.repeat) {
        return
      }
      focusAtKey.current = document.activeElement
      // Escape closes the menu and keeps its usual meaning elsewhere
      if (event.key === 'Escape') {
        isFromKeyboard.current = true
        dispatch({ type: 'escape' })
        return
      }
      const chord = chordOfEvent(event)
      // Anything that is not a letter is left alone, Tab and Enter included
      if (chord === null) {
        return
      }
      isFromKeyboard.current = true
      dispatch({ type: 'key', ...chord })
      // Alt and a letter would open the browser's own menu or type a sign; the editor has taken it
      if (chord.hasModifier) {
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return (): void => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [dispatch])

  // The focus follows the highlight after a physical key, and never after a press on the screen
  useEffect(() => {
    // A change that did not come from the keyboard moves nothing
    if (!isFromKeyboard.current) {
      return
    }
    isFromKeyboard.current = false
    // No item holds the highlight: the focus stays where it is, unless the key closed the menu it stood in
    if (state.highlightedId === null) {
      const panel =
        focusAtKey.current?.closest<HTMLElement>('[data-menu-panel]')
      // A menu that the key closed is inert, and the focus inside it would fall to the page body: its name takes it
      if (panel?.inert === true) {
        handFocus(
          panel
            .closest('[data-window]')
            ?.querySelector<HTMLElement>(
              `[data-menu="${panel.dataset.menuPanel ?? ''}"]`,
            ),
        )
      }
      return
    }
    document
      .querySelector<HTMLElement>(`[data-item-id="${state.highlightedId}"]`)
      ?.focus()
  }, [state])
}
