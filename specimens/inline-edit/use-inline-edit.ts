import { useEffect, useMemo, useReducer, useRef } from 'react'
import type { Dispatch, FocusEvent, KeyboardEvent, RefObject } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'
import { handFocus } from '../shared/hand-focus.ts'

import {
  createEditReducer,
  initialEditState,
  SAVE_DELAY_MS,
  SAVED_FLASH_MS,
} from './edit-model.ts'
import type { EditEvent, EditRules, EditState } from './edit-model.ts'

/** What {@link useInlineEdit} gives the row that draws the value. */
export interface InlineEditControls {
  /** Where the value stands: its phase, saved value, draft, error and the sentence of the status line. */
  readonly state: EditState
  /** The input while it is open. */
  readonly inputRef: RefObject<HTMLInputElement | null>
  /** The read view's button while the row is not open. */
  readonly readRef: RefObject<HTMLButtonElement | null>
  /** The box that holds the input with Save and Cancel, so that the focus moving inside it is not a leaving. */
  readonly editBoxRef: RefObject<HTMLDivElement | null>
  /** Opens the input with the saved value. */
  readonly begin: () => void
  /** Takes what the reader typed. */
  readonly change: (draft: string) => void
  /** Keeps the change, for a key or a button: the focus goes back to the read view when it ends. */
  readonly commitFromKeyboard: () => void
  /** Throws the change away, for a key or a button: the focus goes back to the read view. */
  readonly cancelFromKeyboard: () => void
  /** Reads a key inside the input: Enter keeps the change and Escape throws it away. */
  readonly pressKey: (event: KeyboardEvent<HTMLInputElement>) => void
  /** Reads the focus leaving the input: to Save or Cancel it is part of the edit, anywhere else it keeps the change. */
  readonly leaveInput: (event: FocusEvent<HTMLInputElement>) => void
}

/**
 * Puts the focus in the input, with the value selected, the moment the row opens, so that typing replaces the value.
 *
 * {@link useInlineEdit} calls it with the row's phase and the input's ref.
 *
 * @param phase - Where the row stands.
 * @param inputRef - The input while it is open.
 */
function useFocusOnOpen(
  phase: EditState['phase'],
  inputRef: RefObject<HTMLInputElement | null>,
): void {
  useEffect(() => {
    // Only an open row takes the focus
    if (phase === 'editing') {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [phase, inputRef])
}

/**
 * Plays the made-up server's answer and the Saved mark's end: a save finishes after a moment, and the mark goes after a
 * few more.
 *
 * {@link useInlineEdit} calls it with the row's phase and its dispatch.
 *
 * @param phase - Where the row stands.
 * @param dispatch - Sends an event to the row's reducer.
 */
function useSaveTimers(
  phase: EditState['phase'],
  dispatch: Dispatch<EditEvent>,
): void {
  useEffect(() => {
    // Each phase that waits has one timer, which the next phase clears
    const waits = {
      saving: { event: 'save-finished', milliseconds: SAVE_DELAY_MS },
      saved: { event: 'flash-ended', milliseconds: SAVED_FLASH_MS },
    } as const
    // Only a phase that waits has a timer
    if (phase !== 'saving' && phase !== 'saved') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: waits[phase].event })
    }, waits[phase].milliseconds)
    return (): void => {
      clearTimeout(timer)
    }
  }, [phase, dispatch])
}

/**
 * Keeps the state of one value that reads as text and opens as an input: its reducer, its timers, its focus and the
 * handlers of its keys. A key or a button that ends the edit returns the focus to the read view when the row is plain
 * again; leaving the input keeps the change and leaves the focus where the reader put it.
 *
 * {@link InlineEditRow} calls it once for each value.
 *
 * @param rules - The rules of the value.
 * @param initialValue - The value the row starts with.
 * @returns The state, the refs of the three elements and the handlers.
 *
 * @example
 * ```tsx
 * const edit = useInlineEdit({ isRequired: true, maxLength: 40, noun: 'project name' }, 'Harbour Cup')
 * ```
 */
export function useInlineEdit(
  rules: EditRules,
  initialValue: string,
): InlineEditControls {
  const reducer = useMemo(() => createEditReducer(rules), [rules])
  const [state, dispatch] = useReducer(
    reducer,
    initialEditState(initialValue, rules.noun),
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const readRef = useRef<HTMLButtonElement>(null)
  const editBoxRef = useRef<HTMLDivElement>(null)
  // Whether the focus goes back to the read view when the edit ends: it does for a key or a button, not for a blur
  const returnsFocusRef = useRef(false)

  useFocusOnOpen(state.phase, inputRef)
  useSaveTimers(state.phase, dispatch)

  // When a key or a button ended the edit, the keyboard's place is the read view again, with the keyboard's ring only
  // after a key: a press of Save or Cancel drew it, copied from the input (pr608-dr-101)
  useEffect(() => {
    const isPlain = state.phase === 'reading' || state.phase === 'saved'
    // Only a row that is plain again, after a key or a button, takes the focus back
    if (isPlain && returnsFocusRef.current) {
      returnsFocusRef.current = false
      handFocus(readRef.current)
    }
  }, [state.phase])

  const commitFromKeyboard = (): void => {
    returnsFocusRef.current = true
    dispatch({ type: 'commit' })
    // The saving input stays focused until the value is saved, so a keyboard reader is not dropped
    inputRef.current?.focus()
  }

  const cancelFromKeyboard = (): void => {
    returnsFocusRef.current = true
    dispatch({ type: 'cancel' })
  }

  return {
    state,
    inputRef,
    readRef,
    editBoxRef,
    begin: (): void => {
      dispatch({ type: 'begin' })
    },
    change: (draft): void => {
      returnsFocusRef.current = false
      dispatch({ type: 'change', draft })
    },
    commitFromKeyboard,
    cancelFromKeyboard,
    pressKey: (event): void => {
      // A key an input method is composing with is the input method's
      if (event.nativeEvent.isComposing) {
        return
      }
      // Enter keeps what was typed, Escape throws it away
      if (event.key === 'Enter') {
        event.preventDefault()
        commitFromKeyboard()
      } else if (isEscapeOfPage(event.nativeEvent)) {
        event.preventDefault()
        cancelFromKeyboard()
      }
    },
    leaveInput: (event): void => {
      const next = event.relatedTarget
      // The focus going to Save or Cancel is part of the edit, not the end of it
      if (next instanceof Node && editBoxRef.current?.contains(next)) {
        return
      }
      // Leaving the input keeps the change, and leaves the focus where the reader put it
      if (state.phase === 'editing') {
        returnsFocusRef.current = false
        dispatch({ type: 'commit' })
      }
    },
  }
}
