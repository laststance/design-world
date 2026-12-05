import { useReducer } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import { rangeLabel } from './cell-address.ts'
import { FormulaRow } from './FormulaRow.tsx'
import { clipboardTextOf } from './sheet-clipboard.ts'
import { isEditingPart, keyPressOf } from './sheet-dom.ts'
import { editorKeyAction } from './sheet-keys.ts'
import { sheetReducer } from './sheet-reducer.ts'
import {
  PHASE_NAMES,
  formulaBarText,
  initialSheetState,
  phaseOf,
  selectionOf,
} from './sheet-state.ts'
import { SheetGrid } from './SheetGrid.tsx'
import { SheetHeader } from './SheetHeader.tsx'
import { SheetToolbar } from './SheetToolbar.tsx'
import { StateKey } from './StateKey.tsx'
import { useSheetGrid } from './use-sheet-grid.ts'

/**
 * Reads the clipboard through the browser, if it lets the page.
 *
 * @param fallback - The text to use when the browser refuses: the sheet's own last copy.
 * @returns The system clipboard's text, or the fallback.
 */
async function readClipboardText(fallback: string): Promise<string> {
  try {
    return await navigator.clipboard.readText()
  } catch {
    // The browser refused the page the clipboard (no permission, or no secure context): the sheet's own copy is used
    return fallback
  }
}

/**
 * Writes text to the system clipboard, if the browser lets the page.
 *
 * @param text - The text.
 * @returns Nothing; the promise settles once the browser has answered, and a refusal is no failure: the sheet keeps its own copy.
 */
async function writeClipboardText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // The browser refused the page the clipboard: the copy stays on the sheet and a paste in the sheet still works
  }
}

/**
 * Spreadsheet, Cells and formulas: a grid of cells with column letters and row numbers, a name box and a formula bar,
 * in a fake application. A cell is selected by a click, a tap or the arrow keys, a block by a drag, Shift with an arrow
 * or Select range. Typing replaces a cell, F2 or a double click edits it in place, Enter finishes and Escape drops it.
 * A value that starts with = is a formula (cell references, blocks, + - * / and brackets, SUM, AVERAGE, MIN, MAX and
 * COUNT); the cells that depend on a changed cell are worked out again, and a wrong formula or a circular reference shows
 * a named error. A block is copied and pasted as tab-separated text. Every change is said in a live region, and a key
 * under the grid names each state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `spreadsheet--cells-and-formulas`.
 * The state a specimen starts in makes no difference to a sheet, so it takes no props.
 *
 * @returns The fake application with its sheet.
 *
 * @example
 * ```tsx
 * <CellsAndFormulas />
 * ```
 */
export default function CellsAndFormulas(): ReactElement {
  const [state, dispatch] = useReducer(
    sheetReducer,
    undefined,
    initialSheetState,
  )
  const { scrollerRef, clipboardProxyRef, handlers, editor, act } =
    useSheetGrid(state, dispatch)

  const keepsBarEdit = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Without an edit in hand the bar's keys are the browser's: typing starts the edit through the change handler
    if (state.edit === null) {
      return
    }
    const action = editorKeyAction(state, keyPressOf(event))
    // A key the bar keeps (the caret's, the letters) is not cancelled
    if (action === null) {
      return
    }
    event.preventDefault()
    flushSync(() => {
      act(action)
    })
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-4 px-4 py-5 md:px-6">
        <SheetHeader
          message={state.message}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        <SheetToolbar
          isRangeMode={state.isRangeMode}
          onCopy={() => {
            const text = clipboardTextOf(state)
            void writeClipboardText(text).then(() => {
              dispatch({ type: 'copy', text })
            })
          }}
          onPaste={() => {
            void readClipboardText(state.copied?.text ?? '').then((text) => {
              dispatch({ type: 'paste', text })
            })
          }}
          onRangeModeChange={(isOn) => {
            dispatch({ type: 'set-range-mode', isOn })
          }}
        />
        <FormulaRow
          isEditing={state.edit !== null}
          label={rangeLabel(selectionOf(state))}
          onBlur={(event) => {
            // Moving between the bar and the cell's editor leaves the edit open; leaving both finishes it
            if (
              state.edit?.origin === 'bar' &&
              !isEditingPart(event.relatedTarget)
            ) {
              dispatch({ type: 'commit', then: 'stay' })
            }
          }}
          onChange={(draft) => {
            dispatch({ type: 'change-draft', draft, origin: 'bar' })
          }}
          onGoTo={(text) => {
            act({ type: 'go-to', text })
          }}
          onKeyDown={keepsBarEdit}
          text={formulaBarText(state)}
        />
        <SheetGrid
          act={act}
          clipboardProxyRef={clipboardProxyRef}
          editor={editor}
          handlers={handlers}
          scrollerRef={scrollerRef}
          state={state}
        />
        <StateKey />
      </div>
    </AppScreen>
  )
}
