import type {
  ClipboardEvent,
  KeyboardEvent,
  ReactElement,
  RefObject,
} from 'react'

import { REGION_CLASS } from './class-names.ts'
import { SAMPLE_HTML } from './editor-state.ts'

/** The words the empty region shows, and the screen reader hears as its placeholder. */
export const PLACEHOLDER = 'Write a note for the trip'

/** What {@link EditorSurface} draws. */
interface EditorSurfaceProps {
  /** The ref the editing commands act through. */
  readonly regionRef: RefObject<HTMLDivElement | null>
  /** Whether the region holds nothing a reader could see: the placeholder shows. */
  readonly isEmpty: boolean
  /** Whether the region may not be changed. */
  readonly isReadOnly: boolean
  /** The id of the text that describes the region: its shortcuts. */
  readonly describedBy: string
  /** Called after every edit the browser reports. */
  readonly onInput: () => void
  /** Called on every key down in the region. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  /** Called on every paste in the region. */
  readonly onPaste: (event: ClipboardEvent<HTMLDivElement>) => void
}

/**
 * The editing region: a `div` the browser lets the reader type in (`contenteditable`) that is named as what it is to
 * assistive technology, a text box of many lines (`role="textbox"`, `aria-multiline`) with a name, a placeholder and, when
 * it cannot be changed, `aria-readonly`. It keeps the focus ring inside its edge, grows to a limit and then scrolls, and
 * is left to the browser: React sets its first content and never touches it again, so that the caret and the undo
 * history are the browser's own.
 *
 * The editor draws it under the toolbar.
 *
 * @param props - The ref, whether it is empty or read only, what describes it and the three handlers.
 * @returns The region.
 *
 * @example
 * ```tsx
 * <EditorSurface describedBy="keys" isEmpty={false} isReadOnly={false} onInput={read} onKeyDown={key} onPaste={paste} regionRef={ref} />
 * ```
 */
export function EditorSurface({
  regionRef,
  isEmpty,
  isReadOnly,
  describedBy,
  onInput,
  onKeyDown,
  onPaste,
}: EditorSurfaceProps): ReactElement {
  return (
    <div
      aria-describedby={describedBy}
      aria-label="Trip note"
      aria-multiline="true"
      aria-placeholder={PLACEHOLDER}
      aria-readonly={isReadOnly}
      className={REGION_CLASS}
      contentEditable={!isReadOnly}
      dangerouslySetInnerHTML={{ __html: SAMPLE_HTML }}
      data-empty={isEmpty ? '' : undefined}
      data-placeholder={PLACEHOLDER}
      data-specimen-start=""
      onInput={onInput}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      ref={regionRef}
      role="textbox"
      tabIndex={0}
    />
  )
}
