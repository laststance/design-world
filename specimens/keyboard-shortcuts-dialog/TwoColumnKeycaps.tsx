import { Dialog } from '@base-ui/react/dialog'
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import {
  BUTTON_WORDS_CLASS,
  CLOSE_ON_DARK_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  PAGE_TEXT_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  ACTION_CLASS,
  BODY_CLASS,
  COLUMN_CLASS,
  COLUMNS_CLASS,
  FIELD_CLASS,
  HINT_CLASS,
  NOTE_ROW_CLASS,
  OPENER_CAP_CLASS,
  POPUP_CLASS,
  ROW_CLASS,
  TITLE_BAR_CLASS,
  TITLE_CLASS,
} from './class-names.ts'
import { KeyChord } from './KeyCaps.tsx'
import { columnsOf, isOpenerKey, SHORTCUTS } from './shortcuts-model.ts'
import { StateKey } from './StateKey.tsx'

/** The notes the page lists, so that there is a search field and a page to leave behind the dialog. */
const NOTES: readonly string[] = [
  'Packing list for the lake',
  'Questions for Thursday',
  'Recipe: slow tomato sauce',
]

/**
 * Keyboard shortcuts dialog, Two columns of key caps: a made-up notes app whose question-mark key opens a dialog that
 * lists every shortcut in two columns of four rows, each key drawn as a cap of its own at the end of its row. The key
 * opens it from anywhere but a field (in the search field a question mark is typed), a second press, Escape and the
 * close control shut it, and focus goes back to where it was. A visible button opens it too, for a screen without a
 * keyboard. From 768 px the columns are two, below it one. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `keyboard-shortcuts-dialog--two-column-keycaps`. The state a specimen starts in decides whether the dialog starts
 * open.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its notes, its opener and its dialog.
 *
 * @example
 * ```tsx
 * <TwoColumnKeycaps initialState="open" />
 * ```
 */
export default function TwoColumnKeycaps({
  initialState,
}: SpecimenProps): ReactElement {
  const [isOpen, setIsOpen] = useState(initialState === 'open')
  const closeControl = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  // What had the focus before the list opened, so that Escape gives it back; the opener when nothing but the page did
  const previousFocus = useRef<HTMLElement | null>(null)

  /** Notes which element has the focus, unless it is the page's body, which is nowhere to go back to. */
  function rememberFocus(): void {
    const active = document.activeElement
    previousFocus.current =
      active instanceof HTMLElement && active !== document.body ? active : null
  }

  // The question-mark key is the page's own: it opens the list, and opens nothing while the reader types
  useEffect(() => {
    /**
     * Opens or closes the list when the key press is the opener.
     *
     * @param event - The key press.
     */
    function onKeyDown(event: KeyboardEvent): void {
      // Any other key, and a question mark typed in a field, is not the page's
      if (!isOpenerKey(event)) {
        return
      }
      event.preventDefault()
      rememberFocus()
      setIsOpen((wasOpen) => !wasOpen)
    }
    document.addEventListener('keydown', onKeyDown)
    return (): void => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return (
    <Dialog.Root
      onOpenChange={(open) => {
        // An opening by the button or the key notes where the focus was
        if (open) {
          rememberFocus()
        }
        setIsOpen(open)
      }}
      open={isOpen}
    >
      <AppScreen inert={isOpen}>
        <div className={PAGE_CLASS}>
          <h1 className={PAGE_HEADING_CLASS}>Notes</h1>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1 text-sm text-neutral-200">
              Search notes
              <input
                className={FIELD_CLASS}
                placeholder="Type to filter"
                type="text"
              />
            </label>
            <Dialog.Trigger
              className={QUIET_BUTTON_CLASS}
              data-specimen-start={isOpen ? undefined : ''}
              ref={opener}
            >
              <span className={BUTTON_WORDS_CLASS}>Keyboard shortcuts</span>
              <span aria-hidden="true" className={OPENER_CAP_CLASS}>
                ?
              </span>
            </Dialog.Trigger>
          </div>
          <p className={PAGE_TEXT_CLASS}>
            Press the question-mark key anywhere outside the search field to
            open the list. Inside the field it is typed like any other
            character.
          </p>
          <ul className="flex flex-col gap-2">
            {NOTES.map((note) => (
              <li className={NOTE_ROW_CLASS} key={note}>
                {note}
              </li>
            ))}
          </ul>
          <StateKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={BACKDROP_CLASS} />
        <Dialog.Popup
          className={POPUP_CLASS}
          data-covers-by-design="the entry is the shortcuts dialog itself, and its open card lies over the page it lists keys for"
          data-specimen-overlay=""
          finalFocus={() => previousFocus.current ?? opener.current}
          initialFocus={closeControl}
        >
          <div className={TITLE_BAR_CLASS}>
            <Dialog.Title className={TITLE_CLASS}>
              Keyboard shortcuts
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className={CLOSE_ON_DARK_CLASS}
              data-specimen-start=""
              ref={closeControl}
            >
              <CloseIcon className="size-4" />
            </Dialog.Close>
          </div>
          <div className={BODY_CLASS}>
            <Dialog.Description className={HINT_CLASS}>
              Press ? outside a text field to open this list, and again to close
              it.
            </Dialog.Description>
            <div className={COLUMNS_CLASS}>
              {columnsOf(SHORTCUTS, 2).map((column) => (
                <ul className={COLUMN_CLASS} key={column[0]?.id}>
                  {column.map((shortcut) => (
                    <li className={ROW_CLASS} key={shortcut.id}>
                      <span className={ACTION_CLASS}>{shortcut.action}</span>
                      <KeyChord keys={shortcut.keys} />
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
