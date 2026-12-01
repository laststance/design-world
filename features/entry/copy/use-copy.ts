import { useEffect, useRef, useState } from 'react'

import { copyToClipboard } from '../stage/copy-text.ts'
import type { CopyOutcome } from '../stage/copy-text.ts'

/** How long the control reads "Copied" before it shows its label again. */
const COPIED_DURATION_MS = 2000

/** What a press on the control led to, and the text it was for: the control says "Copied" only of that text. */
interface CopyResult {
  readonly outcome: CopyOutcome
  readonly text: string
  /** What the text was copied as a part of. */
  readonly subject: string
  /** Whether the reader is still where they pressed: only then may the text to copy by hand take focus. */
  readonly isReaderThere: boolean
  /** The number of the press, which makes the text to copy by hand anew (and selected again) after another refusal. */
  readonly press: number
}

/** What a copy control shows and does. */
interface CopyState {
  /** What the latest press led to, while it is an answer about the text the control holds; else `null`. */
  readonly result: CopyResult | null
  /** Asks the browser to copy the text. */
  readonly copy: () => Promise<void>
  /** Puts the answer away. */
  readonly close: () => void
}

/**
 * Holds what a press on a copy control led to. "Copied" goes two seconds after the text was on the clipboard, with every
 * press anew; a refusal stays until the reader closes it. An answer belongs to the text that was copied and to what it
 * is the text of (two variants can have the same Prompt): given another it is dropped for good, and it does not come
 * back when the first does. The browser may answer late: an answer counts only while the control holds the text it was
 * asked for, without a break, no later press was made and the reader has not closed the text to copy by hand since.
 *
 * The copy control calls it while it renders.
 *
 * @param text - The text the control copies.
 * @param subject - What the text is the text of: a variant's id.
 * @returns What the latest press led to, and what copying and closing do.
 *
 * @example
 * ```tsx
 * const { result, copy, close } = useCopy('Open the details in a drawer.', 'drawer--push')
 * ```
 */
export function useCopy(text: string, subject: string): CopyState {
  const [result, setResult] = useState<CopyResult | null>(null)
  const latestPress = useRef(0)
  const isOfThis = result?.text === text && result.subject === subject
  // Given another text the answer goes in this very render, so that it cannot come back, and take focus, with the text
  if (result !== null && !isOfThis) {
    setResult(null)
  }
  const current = isOfThis ? result : null
  const outcome = current?.outcome
  const press = current?.press

  // The time starts again with every press that copied, so a second "Copied" does not go with the first one's
  useEffect(() => {
    // Only "Copied" goes back to the label, after a while; a refusal stays until the reader closes it
    if (outcome !== 'copied') {
      return undefined
    }
    const timer = setTimeout(() => {
      setResult(null)
    }, COPIED_DURATION_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [outcome, press])

  // An answer that is still on its way when the text changes, or the control goes, is an answer to nothing
  useEffect(
    () => (): void => {
      latestPress.current += 1
    },
    [text, subject],
  )

  const copy = async (): Promise<void> => {
    latestPress.current += 1
    const press = latestPress.current
    const focusAtPress = document.activeElement
    const answer = await copyToClipboard(text, navigator.clipboard)
    // Only the latest press of the text the control still holds gets its answer shown
    if (latestPress.current === press) {
      setResult({
        outcome: answer,
        text,
        subject,
        isReaderThere: document.activeElement === focusAtPress,
        press,
      })
    }
  }

  return {
    result: current,
    copy,
    close: (): void => {
      // An answer still on its way would open again what the reader has just put away
      latestPress.current += 1
      setResult(null)
    },
  }
}
