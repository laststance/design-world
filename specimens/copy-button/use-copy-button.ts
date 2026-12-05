import { useEffect, useReducer } from 'react'
import type { RefObject } from 'react'

import { copyWithMinimumTime, selectText } from './clipboard.ts'
import type { ClipboardWriter } from './clipboard.ts'
import { COPYING_MINIMUM_MS, copyReducer, resetDelayOf } from './copy-model.ts'
import type { CopyPhase } from './copy-model.ts'

/** What {@link useCopyButton} needs. */
interface UseCopyButtonOptions {
  /** The text a press copies. */
  readonly text: string
  /** Writes to the clipboard; the page's writer, which may pretend to be blocked. */
  readonly write: ClipboardWriter
  /** The element that shows the text: it is selected when the clipboard refuses, so that the person can copy by hand. */
  readonly selectTarget: RefObject<HTMLElement | null>
}

/** What {@link useCopyButton} gives the button. */
interface CopyButtonControl {
  /** The phase the button is in. */
  readonly phase: CopyPhase
  /** Called on a press: starts a copy, unless one is already running. */
  readonly press: () => void
}

/**
 * Runs one copy button: the phase of its press, the write to the clipboard with its minimum copying time, the timer that
 * takes the confirmation away and sends the button back to idle, and the selection of the text after a refusal.
 *
 * Each section of the specimen calls it once, for its own button.
 *
 * @param options - The text to copy, the writer and the element that shows the text.
 * @returns The phase and the press handler.
 *
 * @example
 * ```tsx
 * const { phase, press } = useCopyButton({ text: 'garden-cli grow', write, selectTarget: codeRef })
 * ```
 */
export function useCopyButton({
  text,
  write,
  selectTarget,
}: UseCopyButtonOptions): CopyButtonControl {
  const [phase, dispatch] = useReducer(copyReducer, 'idle')

  // A confirmation ends by itself; pressing again restarts the effect, so the old timer never ends a new press
  useEffect(() => {
    const delay = resetDelayOf(phase)
    // Idle and copying wait for an event, not for a timer
    if (delay === null) {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'reset' })
    }, delay)
    return (): void => {
      clearTimeout(timer)
    }
  }, [phase])

  // The clipboard refused: the text is selected, so that Ctrl+C or Command+C copies it by hand
  useEffect(() => {
    // Only a refusal selects the text, and only when the element is on the page
    if (phase === 'failed' && selectTarget.current !== null) {
      selectText(selectTarget.current)
    }
  }, [phase, selectTarget])

  const press = (): void => {
    // A second press while the first still writes would copy twice
    if (phase === 'copying') {
      return
    }
    dispatch({ type: 'press' })
    void copyWithMinimumTime(write, text, COPYING_MINIMUM_MS).then(
      (didCopy) => {
        dispatch({ type: didCopy ? 'succeeded' : 'refused' })
      },
    )
  }

  return { phase, press }
}
