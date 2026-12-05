import { Toggle } from '@base-ui/react/toggle'
import { Toolbar } from '@base-ui/react/toolbar'
import { Fragment } from 'react'
import type { MouseEvent, ReactElement } from 'react'

import {
  FORMAT_BUTTON_CLASS,
  SEPARATOR_CLASS,
  TOOLBAR_CLASS,
} from './class-names.ts'
import { FORMATS } from './document-model.ts'
import type { Format, FormatId, Marks } from './document-model.ts'

/** What {@link FormatToolbar} draws. */
interface FormatToolbarProps {
  /** Which formats are on at the caret: each button says `aria-pressed` for its own. */
  readonly marks: Marks
  /** Whether the region is read only: every button is then off. */
  readonly isReadOnly: boolean
  /** Called when a button is pressed, with the format it stands for. */
  readonly onFormat: (format: Format) => void
}

/**
 * The glyph of each toolbar button: the letter written in its own style for the three marks, and a list drawn for the
 * two kinds of list. Every glyph is hidden from assistive technology, because the button's name says what it does.
 */
const GLYPHS: Readonly<Record<FormatId, ReactElement>> = {
  bold: <span className="font-bold">B</span>,
  italic: <span className="italic">I</span>,
  underline: <u>U</u>,
  'bulleted-list': (
    <svg
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" fill="currentColor" r="1" />
      <circle cx="4.5" cy="12" fill="currentColor" r="1" />
      <circle cx="4.5" cy="18" fill="currentColor" r="1" />
    </svg>
  ),
  'numbered-list': (
    <svg
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="M4 5.5 5.5 5v3.5M4 18.5c0-1 2-1 2-2.2S4 15 4 15M4 12.5h2" />
    </svg>
  ),
}

/**
 * Keeps a press on the toolbar from taking the focus, and the selection with it, off the text: a button that took the
 * focus would leave the region with nothing selected for the command to act on.
 *
 * @param event - The mouse press on the toolbar.
 *
 * @example
 * ```tsx
 * <Toolbar.Root onMouseDown={keepSelection} />
 * ```
 */
function keepSelection(event: MouseEvent<HTMLElement>): void {
  event.preventDefault()
}

/**
 * The toolbar over the editing region: Bold, Italic and Underline, then Bulleted list and Numbered list. It is a Base UI
 * toolbar, so it has the role `toolbar`, one tab stop and the arrow keys, Home and End between its buttons. Each
 * button is a toggle that says `aria-pressed` for the format at the caret, and the page reads that from the browser as
 * the caret moves. A press with the pointer does not take the selection out of the text. Read only, every button is off.
 *
 * The editor draws it above the region.
 *
 * @param props - The marks at the caret, whether the region is read only and the press handler.
 * @returns The toolbar.
 *
 * @example
 * ```tsx
 * <FormatToolbar isReadOnly={false} marks={marks} onFormat={applyFormat} />
 * ```
 */
export function FormatToolbar({
  marks,
  isReadOnly,
  onFormat,
}: FormatToolbarProps): ReactElement {
  return (
    <Toolbar.Root
      aria-label="Text formatting"
      className={TOOLBAR_CLASS}
      disabled={isReadOnly}
      onMouseDown={keepSelection}
    >
      {FORMATS.map((format) => (
        <Fragment key={format.id}>
          {format.id === 'bulleted-list' ? (
            <Toolbar.Separator className={SEPARATOR_CLASS} />
          ) : null}
          <Toolbar.Button
            render={
              <Toggle
                aria-label={format.label}
                onPressedChange={() => {
                  onFormat(format)
                }}
                pressed={marks[format.id]}
              />
            }
            className={FORMAT_BUTTON_CLASS}
          >
            <span aria-hidden="true" className="contents">
              {GLYPHS[format.id]}
            </span>
          </Toolbar.Button>
        </Fragment>
      ))}
    </Toolbar.Root>
  )
}
