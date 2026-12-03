import { useId, useRef } from 'react'
import type { KeyboardEvent, ReactElement, ReactNode } from 'react'

import { useCopy } from './use-copy.ts'

/** The key that puts the text to copy by hand away, as its Close button does. */
const CLOSE_KEY = 'Escape'

/** What {@link CopyControl} copies and how it looks. */
interface CopyControlProps {
  /** The text the control puts on the clipboard. */
  readonly text: string
  /** What the text is the text of (a variant's id), for a control that is given another: two can have the same text. */
  readonly subject?: string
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
 * its label again, and the answer does not come back when the first text does. The browser may answer late: an answer
 * counts only while the text is the one it was asked for, without a break, and no later press was made; and the text
 * to copy by hand takes focus only when focus is still where it was at the press. Escape puts that text away wherever
 * focus is in the control.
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
  subject = '',
  label,
  nameDetail,
  announcement,
  tone,
}: CopyControlProps): ReactElement {
  const { result, copy, close } = useCopy(text, subject)
  const fallbackLineId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const outcome = result?.outcome

  const putAway = (): void => {
    close()
    // What had focus is gone with the text: the reader goes on from the control
    button.current?.focus()
  }
  const closeOnEscape = (event: KeyboardEvent): void => {
    // There is something to put away; every other key is the text field's, or the button's
    if (outcome === 'refused' && event.key === CLOSE_KEY) {
      putAway()
    }
  }

  return (
    <div
      className="copy-control"
      data-outcome={outcome ?? 'none'}
      data-tone={tone}
      onKeyDown={closeOnEscape}
    >
      <button
        className="copy-button pill"
        onClick={copy}
        ref={button}
        type="button"
      >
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
          isReaderThere={result?.isReaderThere === true}
          key={result?.press}
          lineId={fallbackLineId}
          onClose={putAway}
          text={text}
        />
      )}
    </div>
  )
}

/**
 * Focuses the text to copy by hand as soon as it appears; the field selects its text whenever it has focus, so that
 * the reader's own copy takes it.
 *
 * @param field - The text field, or `null` when it goes.
 */
function takeFocus(field: HTMLTextAreaElement | null): void {
  field?.focus()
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
 * takes it, with one line saying so, and a button to put it away. When the answer came after the reader had moved on,
 * the text leaves focus where they are, and the line says how to select it. Escape closes it as the button does, also
 * from the control itself ({@link CopyControl}).
 *
 * @param props - The text, the id of its line, and what closing does.
 * @returns The text to copy by hand.
 */
function CopyByHand({
  text,
  lineId,
  isReaderThere,
  onClose,
}: {
  readonly text: string
  readonly lineId: string
  readonly isReaderThere: boolean
  readonly onClose: () => void
}): ReactElement {
  return (
    <div className="copy-by-hand">
      <p className="copy-by-hand-line" id={lineId}>
        The browser did not let the page copy.{' '}
        {isReaderThere ? 'The text is selected' : 'Press the text to select it'}
        : copy it with Ctrl+C, or ⌘C on a Mac.
      </p>
      <textarea
        aria-describedby={lineId}
        aria-label="Text to copy"
        className="copy-by-hand-text"
        onFocus={(event) => {
          event.currentTarget.select()
        }}
        readOnly
        ref={isReaderThere ? takeFocus : undefined}
        rows={6}
        value={text}
      />
      <button
        className="copy-by-hand-close pill"
        onClick={onClose}
        type="button"
      >
        Close
      </button>
    </div>
  )
}
