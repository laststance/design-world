import { useEffect, useId, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { copyToClipboard } from '../stage/copy-text.ts'
import type { CopyOutcome } from '../stage/copy-text.ts'

/** How long the control reads "Copied" before it shows its label again. */
const COPIED_DURATION_MS = 2000

/** What a press on the control led to, and the text it was for: the control says "Copied" only of that text. */
interface CopyResult {
  readonly outcome: CopyOutcome
  readonly text: string
}

/** What {@link CopyControl} copies and how it looks. */
interface CopyControlProps {
  /** The text the control puts on the clipboard. */
  readonly text: string
  /** The control's words: a string, or the stage's parts that show one variant's label at a time. */
  readonly label: ReactNode
  /**
   * Words that complete the control's name after its label, for assistive technology only: several controls on a
   * page read "Copy", and "Copy the Prompt for Push" tells them apart. The name still starts with the visible words.
   */
  readonly nameDetail?: string
  /** What the polite live region says once the text is on the clipboard. */
  readonly announcement: string
  /** `primary`: the page's one white control; `quiet`: a small dark "Copy". */
  readonly tone: 'primary' | 'quiet'
}

/**
 * A control that copies a text: on success it reads "Copied" with a tick for two seconds and a polite live region
 * says so; when the browser refuses the clipboard, the text appears on the spot, selected, with one line asking the
 * reader to copy it by hand. Either answer belongs to the text that was copied: given another text the control shows
 * its label again, and the answer does not come back when the first text does.
 *
 * The stage's island renders the primary one (the Prompt and the checks of the variant on the stage); the entry
 * page renders quiet ones as small islands of their own beside each Prompt of the Variants section and the entry's
 * Prompt.
 *
 * @param props - The text, the label, what completes its name, the announcement and the tone.
 * @returns The control, its live region and, after a refusal, the text to copy by hand.
 *
 * @example
 * ```astro
 * <CopyControl client:idle announcement="Copied the Prompt." label="Copy" nameDetail="the entry's Prompt" text={entry.prompt} tone="quiet" />
 * ```
 */
export function CopyControl({
  text,
  label,
  nameDetail,
  announcement,
  tone,
}: CopyControlProps): ReactElement {
  const [result, setResult] = useState<CopyResult | null>(null)
  const fallbackLineId = useId()
  // A result belongs to the text that was copied. Given another text it is dropped for good, in this very render:
  // neither "Copied" nor the text to copy by hand comes back, and takes focus, when the reader returns to the text
  if (result !== null && result.text !== text) {
    setResult(null)
  }
  const outcome =
    result !== null && result.text === text ? result.outcome : null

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
  }, [outcome])

  const copy = async (): Promise<void> => {
    setResult({
      outcome: await copyToClipboard(text, navigator.clipboard),
      text,
    })
  }

  return (
    <div
      className="copy-control"
      data-outcome={outcome ?? 'none'}
      data-tone={tone}
    >
      <button className="copy-button" onClick={copy} type="button">
        {/* Both faces keep their place in one cell, so the control keeps its width when it reads "Copied"; the face
            not shown is hidden from assistive technology too */}
        <span
          aria-hidden={outcome === 'copied' ? true : undefined}
          className="copy-face"
          data-face="label"
        >
          {label}
          {/* Not shown: it tells this control from the others that read the same */}
          {nameDetail !== undefined && (
            <span className="entry-visually-hidden"> {nameDetail}</span>
          )}
        </span>
        <span
          aria-hidden={outcome === 'copied' ? undefined : true}
          className="copy-face"
          data-face="copied"
        >
          <CopiedLabel />
        </span>
      </button>
      <span aria-live="polite" className="entry-visually-hidden">
        {outcome === 'copied' ? announcement : ''}
      </span>
      {outcome === 'refused' && (
        <CopyByHand
          lineId={fallbackLineId}
          onClose={() => {
            setResult(null)
          }}
          text={text}
        />
      )}
    </div>
  )
}

/**
 * Focuses and selects the text to copy by hand as soon as it appears, so that the reader's own copy takes it.
 *
 * @param field - The text field, or `null` when it goes.
 */
function selectForCopy(field: HTMLTextAreaElement | null): void {
  field?.focus()
  field?.select()
}

/**
 * The control's words while the text is on the clipboard: a tick and "Copied".
 *
 * @returns The label.
 */
function CopiedLabel(): ReactElement {
  return (
    <>
      <svg
        aria-hidden="true"
        className="copy-tick"
        fill="none"
        height="16"
        viewBox="0 0 16 16"
        width="16"
      >
        <path
          d="M3 8.5 6.5 12 13 4.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
      Copied
    </>
  )
}

/**
 * What the control shows when the browser refuses the clipboard: the text, selected so that the reader's own copy
 * takes it, with one line saying so, and a button to put it away.
 *
 * @param props - The text, the id of its line, and what closing does.
 * @returns The text to copy by hand.
 */
function CopyByHand({
  text,
  lineId,
  onClose,
}: {
  readonly text: string
  readonly lineId: string
  readonly onClose: () => void
}): ReactElement {
  return (
    <div className="copy-by-hand">
      <p className="copy-by-hand-line" id={lineId}>
        The browser did not let the page copy. The text is selected: copy it
        with Ctrl+C, or ⌘C on a Mac.
      </p>
      <textarea
        aria-describedby={lineId}
        aria-label="Text to copy"
        className="copy-by-hand-text"
        readOnly
        ref={selectForCopy}
        rows={6}
        value={text}
      />
      <button className="copy-by-hand-close" onClick={onClose} type="button">
        Close
      </button>
    </div>
  )
}
