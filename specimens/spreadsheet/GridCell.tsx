import { memo, useLayoutEffect, useRef } from 'react'
import type { FocusEvent, KeyboardEvent, ReactElement } from 'react'

import {
  CELL_CLASS,
  CELL_EDITOR_CLASS,
  CELL_TEXT_CLASS,
} from './class-names.ts'
import type { CellView } from './sheet-view.ts'

/** What the editor of a cell needs: the draft and what to do with typing, keys and the focus leaving. */
export interface CellEditorProps {
  /** The text being typed. */
  readonly draft: string
  /** Called with the whole new text on each change. */
  readonly onChange: (draft: string) => void
  /** Called on each key press inside the editor. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  /** Called when the focus leaves the editor. */
  readonly onBlur: (event: FocusEvent<HTMLInputElement>) => void
}

/** What {@link CellEditor} draws. */
interface CellEditorViewProps extends CellEditorProps {
  /** The address of the cell the editor is in, which names it. */
  readonly address: string
}

/**
 * The editor that takes a cell's place while it is edited: a text field with the draft, which takes the focus when it
 * appears, with its caret at the end of the text.
 *
 * {@link GridCell} draws it in the active cell when the edit began in the cell (by typing, F2 or a double click).
 *
 * @param props - The cell's address and the editor's text and handlers.
 * @returns The text field.
 *
 * @example
 * ```tsx
 * <CellEditor address="B2" draft="1200" onBlur={stop} onChange={set} onKeyDown={keys} />
 * ```
 */
function CellEditor({
  address,
  draft,
  onChange,
  onKeyDown,
  onBlur,
}: CellEditorViewProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null)
  // The editor takes the focus as it appears, with the caret after the text, so that typing goes on where it left off
  useLayoutEffect(() => {
    const input = inputRef.current
    input?.focus()
    input?.setSelectionRange(input.value.length, input.value.length)
  }, [])
  return (
    <input
      aria-label={`Edit ${address}`}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      className={CELL_EDITOR_CLASS}
      data-cell-editor=""
      onBlur={onBlur}
      onChange={(event) => {
        onChange(event.currentTarget.value)
      }}
      onKeyDown={onKeyDown}
      ref={inputRef}
      spellCheck={false}
      type="text"
      value={draft}
    />
  )
}

/**
 * Turns the flags of a cell into the data attributes that its styles read: an attribute with no value for a flag that
 * is on, none for a flag that is off.
 *
 * @param flags - Each flag by the name that follows `data-`.
 * @returns The attributes, to spread over the cell.
 */
function marksOf(
  flags: Readonly<Record<string, boolean>>,
): Record<string, '' | undefined> {
  return Object.fromEntries(
    Object.entries(flags).map(([name, isOn]) => [
      `data-${name}`,
      isOn ? '' : undefined,
    ]),
  )
}

/** What {@link GridCell} draws: the cell's view and, for the active cell while it is edited, its editor. */
interface GridCellProps extends CellView {
  /** The editor, present only on the active cell while the edit began in the cell. */
  readonly editor: CellEditorProps | undefined
}

/**
 * One cell of the grid: a grid cell with its text, an `fx` mark when it holds a formula, and the states it can be in
 * as data attributes that the styles read. Only the active cell has a tab stop (roving `tabIndex`), so the grid is one
 * stop of the page's Tab order, and the arrow keys move inside it. A cell redraws only when its own view changes.
 *
 * {@link SheetGrid} draws one for each cell of the sheet.
 *
 * @param props - The cell's view and its editor.
 * @returns The cell.
 *
 * @example
 * ```tsx
 * <GridCell {...cellViewOf(state, { row: 1, column: 1 })} editor={undefined} />
 * ```
 */
export const GridCell = memo(function GridCell({
  address,
  row,
  column,
  text,
  kind,
  isFormula,
  label,
  isSelected,
  isActive,
  isPasted,
  isCopied,
  isRecalculated,
  isCircular,
  editor,
}: GridCellProps): ReactElement {
  const isError = kind === 'error'
  return (
    <div
      aria-invalid={isError ? true : undefined}
      aria-label={editor === undefined ? label : undefined}
      aria-selected={isSelected}
      className={CELL_CLASS}
      data-cell={address}
      data-column={column}
      data-kind={kind}
      data-row={row}
      role="gridcell"
      tabIndex={isActive ? 0 : -1}
      {...marksOf({
        active: isActive,
        circular: isCircular,
        copied: isCopied,
        error: isError,
        formula: isFormula,
        pasted: isPasted,
        recalculated: isRecalculated,
        'specimen-start': isActive,
      })}
    >
      <span className={CELL_TEXT_CLASS} data-cell-text="">
        {text}
      </span>
      {editor === undefined ? null : (
        <CellEditor address={address} {...editor} />
      )}
    </div>
  )
})
