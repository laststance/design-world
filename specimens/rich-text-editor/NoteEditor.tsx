import { useId, useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  KEPT_CLASS,
  KEY_CAP_CLASS,
  OFF_BUTTON_CLASS,
  PART_HEADING_CLASS,
  TOGGLE_ON_CLASS,
} from './class-names.ts'
import { editorReducer, initialEditorState } from './editor-state.ts'
import { EditorSurface } from './EditorSurface.tsx'
import { FormatToolbar } from './FormatToolbar.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { useEditorCommands } from './use-editor-commands.ts'

/**
 * Rich text editor, Trip note: a made-up note of a lake weekend in an editing surface under a toolbar. The toolbar
 * (Bold, Italic, Underline, Bulleted list, Numbered list) is one tab stop with arrow keys and its buttons say
 * `aria-pressed` for the text at the caret; the region is a multi-line text box that the browser edits, so formatting
 * goes through the browser's editing commands, Ctrl or Cmd with B, I and U work in all three engines, and a paste
 * is kept as plain text. Under the region the page shows the small document that the editor keeps: paragraphs and
 * lists with three marks, whatever markup the engine made. Read only, Clear note and Load sample show the other states.
 * Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `rich-text-editor--trip-note`.
 * The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the editor, the document it keeps, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <NoteEditor />
 * ```
 */
export default function NoteEditor(): ReactElement {
  const [state, dispatch] = useReducer(
    editorReducer,
    undefined,
    initialEditorState,
  )
  const commands = useEditorCommands(dispatch)
  const keysId = useId()
  const keptId = useId()

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Write and format a note. Select text and press a toolbar button, or use Ctrl or Cmd with B, I and U. The buttons follow the caret, and a paste comes in as plain text. Nothing is saved."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Trip note"
      >
        <div className="flex flex-col">
          <FormatToolbar
            isReadOnly={state.isReadOnly}
            marks={state.marks}
            onFormat={commands.applyFormat}
          />
          <EditorSurface
            describedBy={keysId}
            isEmpty={state.isEmpty}
            isReadOnly={state.isReadOnly}
            onInput={commands.readRegion}
            onKeyDown={commands.pressKey}
            onPaste={commands.paste}
            regionRef={commands.regionRef}
          />
        </div>
        <p className="text-sm text-neutral-300" id={keysId}>
          Shortcuts: <kbd className={KEY_CAP_CLASS}>Ctrl</kbd> or{' '}
          <kbd className={KEY_CAP_CLASS}>Cmd</kbd> with{' '}
          <kbd className={KEY_CAP_CLASS}>B</kbd>,{' '}
          <kbd className={KEY_CAP_CLASS}>I</kbd> or{' '}
          <kbd className={KEY_CAP_CLASS}>U</kbd>. A paste keeps the words only.
        </p>
        <div className="flex flex-wrap gap-2 max-[30rem]:[&>*]:grow">
          <button
            aria-pressed={state.isReadOnly}
            className={`${QUIET_BUTTON_CLASS} ${TOGGLE_ON_CLASS}`}
            onClick={() => {
              dispatch({
                type: 'set-read-only',
                isReadOnly: !state.isReadOnly,
              })
            }}
            type="button"
          >
            Read only
          </button>
          <button
            className={`${QUIET_BUTTON_CLASS} ${OFF_BUTTON_CLASS}`}
            disabled={state.isReadOnly}
            onClick={commands.clear}
            type="button"
          >
            Clear note
          </button>
          <button
            className={`${QUIET_BUTTON_CLASS} ${OFF_BUTTON_CLASS}`}
            disabled={state.isReadOnly}
            onClick={commands.loadSample}
            type="button"
          >
            Load sample
          </button>
        </div>
        <section aria-labelledby={keptId} className="flex flex-col gap-2">
          <h2 className={PART_HEADING_CLASS} id={keptId}>
            What the editor keeps
          </h2>
          <pre
            aria-label="The markup the editor keeps, scroll to read every line"
            className={KEPT_CLASS}
            role="region"
            tabIndex={0}
          >
            {state.kept === '' ? '(nothing yet)' : state.kept}
          </pre>
        </section>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last action: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
