import {
  SHEET_COLUMNS,
  SHEET_ROWS,
  addressOf,
  parseRange,
  rangeBetween,
  rangeLabel,
} from './cell-address.ts'
import type { CellPosition, CellRange } from './cell-address.ts'
import {
  clearedState,
  copiedState,
  cutState,
  pastedState,
} from './sheet-clipboard.ts'
import {
  committedWords,
  recalculatedWords,
  selectedWords,
} from './sheet-messages.ts'
import { PAGE_ROWS, jumpedTo, movedBy, steppedFrom } from './sheet-movement.ts'
import { isBlockSelected, rawAtActive, selectionOf } from './sheet-state.ts'
import type { CommitMove, SheetAction, SheetState } from './sheet-state.ts'
import { withCell, withContents } from './sheet-update.ts'
import { loopOf, valueIn } from './sheet-values.ts'

/**
 * Moves the selection: the sentence says the block, or nothing for one cell (a screen reader says the cell that takes
 * the focus), the paste and recalculation marks of the last change go, and Tab now moves between cells.
 *
 * @param state - The sheet's state.
 * @param selection - The new selection: its anchor, its extent and its active cell.
 * @returns The state with the selection moved.
 */
function withSelection(
  state: SheetState,
  selection: Pick<SheetState, 'anchor' | 'extent' | 'active'>,
): SheetState {
  const next = { ...state, ...selection }
  return {
    ...next,
    pasted: null,
    recalculated: [],
    isTabMoving: true,
    message: isBlockSelected(next) ? selectedWords(selectionOf(next)) : '',
  }
}

/**
 * Makes one cell the whole selection.
 *
 * @param state - The sheet's state.
 * @param position - The cell.
 * @returns The state with that cell selected and active.
 */
function selectCell(state: SheetState, position: CellPosition): SheetState {
  return withSelection(state, {
    anchor: position,
    extent: position,
    active: position,
  })
}

/**
 * Selects a block, with its first corner active.
 *
 * @param state - The sheet's state.
 * @param range - The block.
 * @returns The state with the block selected.
 */
function selectBlock(state: SheetState, range: CellRange): SheetState {
  return withSelection(state, {
    anchor: range.start,
    extent: range.end,
    active: range.start,
  })
}

/**
 * Extends the selection to a place: the block grows from the active cell.
 *
 * @param state - The sheet's state.
 * @param extent - The place of the moving corner.
 * @returns The state with the block selected.
 */
function extendTo(state: SheetState, extent: CellPosition): SheetState {
  return withSelection(state, {
    anchor: state.active,
    extent,
    active: state.active,
  })
}

/**
 * Finishes the edit in hand: its text becomes the cell's content, the sheet is worked out again and the sentence says
 * what the cell holds now. An edit that changed nothing says nothing.
 *
 * @param state - The sheet's state.
 * @returns The state with no edit in hand.
 */
function finishEdit(state: SheetState): SheetState {
  const edit = state.edit
  // No edit, nothing to finish
  if (edit === null) {
    return state
  }
  const address = addressOf(state.active)
  const text = edit.draft.trim()
  const ended = { ...state, edit: null, pasted: null, isCopyMarked: false }
  // An edit that left the text as it was changes nothing
  if (text === rawAtActive(state)) {
    return { ...ended, recalculated: [], message: '' }
  }
  const next = withContents(
    ended,
    withCell(state.contents, address, text),
    [address],
    new Set([address]),
  )
  return {
    ...next,
    message: `${committedWords({
      address,
      raw: text,
      value: valueIn(next.sheet, state.active),
      loop: loopOf(next.sheet, address),
    })}${recalculatedWords(next.recalculated.length)}`,
  }
}

/** How Tab and Enter walk, by the move that names them. */
const WALKS: Readonly<
  Partial<
    Record<
      CommitMove,
      { order: 'row-major' | 'column-major'; direction: 1 | -1 }
    >
  >
> = {
  enter: { order: 'column-major', direction: 1 },
  'shift-enter': { order: 'column-major', direction: -1 },
  tab: { order: 'row-major', direction: 1 },
  'shift-tab': { order: 'row-major', direction: -1 },
}

/** How far each arrow moves the active cell after an edit. */
const ARROW_STEPS: Readonly<
  Partial<Record<CommitMove, { rows: number; columns: number }>>
> = {
  up: { rows: -1, columns: 0 },
  down: { rows: 1, columns: 0 },
  left: { rows: 0, columns: -1 },
  right: { rows: 0, columns: 1 },
}

/**
 * Moves the active cell after an edit, by the key that ended it. Enter and Tab walk inside a block that is selected and
 * move the single cell otherwise; an arrow leaves the block and moves the one cell.
 *
 * @param state - The sheet's state, with no edit in hand.
 * @param then - The move.
 * @returns The state after the move.
 */
function movedAfter(state: SheetState, then: CommitMove): SheetState {
  const walk = WALKS[then]
  // Enter and Tab walk the cells, inside the block when there is one
  if (walk !== undefined) {
    const target = steppedFrom(
      selectionOf(state),
      state.active,
      walk.order,
      walk.direction,
    )
    return isBlockSelected(state)
      ? { ...state, active: target }
      : { ...state, anchor: target, extent: target, active: target }
  }
  const step = ARROW_STEPS[then] ?? { rows: 0, columns: 0 }
  const target = movedBy(state.active, step.rows, step.columns)
  return { ...state, anchor: target, extent: target, active: target }
}

/**
 * Finishes the edit, if one is in hand, and moves the active cell the way the key that ended it moves it. Tab and Enter
 * call it with no edit in hand to walk the cells.
 *
 * @param state - The sheet's state.
 * @param then - Where the active cell goes.
 * @returns The state after the move.
 */
function commitThenMove(state: SheetState, then: CommitMove): SheetState {
  const finished = finishEdit(state)
  return {
    ...(then === 'stay' ? finished : movedAfter(finished, then)),
    isTabMoving: true,
  }
}

/**
 * Moves the selection by a key that moves the active cell (an arrow, Page Up, Page Down, Home, End) or, with Shift,
 * the moving corner of the block.
 *
 * @param state - The sheet's state.
 * @param target - Where the key leads from a place.
 * @param extend - Whether the key extends the block.
 * @returns The state after the move.
 */
function movedState(
  state: SheetState,
  target: (from: CellPosition) => CellPosition,
  extend: boolean,
): SheetState {
  // With Shift the moving corner goes; without it the active cell goes and the block collapses to it
  return extend
    ? extendTo(state, target(state.extent))
    : selectCell(state, target(state.active))
}

/**
 * Ends what is being typed without keeping it.
 *
 * @param state - The sheet's state.
 * @returns The state with no edit in hand and a sentence that says what the cell keeps.
 */
function cancelledState(state: SheetState): SheetState {
  const raw = rawAtActive(state)
  return {
    ...state,
    edit: null,
    message: `Editing cancelled. ${addressOf(state.active)} ${raw === '' ? 'stays empty' : `keeps ${raw}`}.`,
  }
}

/**
 * Starts typing into the active cell.
 *
 * @param state - The sheet's state.
 * @param action - The way the edit begins.
 * @returns The state with an edit in hand.
 */
function beganEdit(
  state: SheetState,
  action: Extract<SheetAction, { type: 'begin-edit' }>,
): SheetState {
  // An edit already in hand goes on
  if (state.edit !== null) {
    return state
  }
  return {
    ...state,
    edit: {
      draft: action.initial ?? rawAtActive(state),
      kind: action.kind,
      origin: 'cell',
    },
    pasted: null,
    recalculated: [],
    isTabMoving: true,
    message: '',
  }
}

/**
 * Takes a cell or a block typed into the name box.
 *
 * @param state - The sheet's state.
 * @param text - What was typed.
 * @returns The state with the block selected, or a sentence that says what to type.
 */
function wentTo(state: SheetState, text: string): SheetState {
  const range = parseRange(text)
  // Text that is no cell or block of the sheet is said, and nothing moves
  if (range === null) {
    return {
      ...state,
      message: `"${text.trim()}" is not a cell of this sheet. Type a cell such as C5 or a block such as B2:D4.`,
    }
  }
  const selected = selectBlock(finishEdit(state), range)
  return {
    ...selected,
    message: `Went to ${rangeLabel(range)}.`,
  }
}

/**
 * Handles the actions that move the selection.
 *
 * @param state - The sheet's state.
 * @param action - The action.
 * @returns The new state, or `null` when the action is not a selection's.
 */
function reduceSelection(
  state: SheetState,
  action: SheetAction,
): SheetState | null {
  const committed = finishEdit(state)
  // The actions that select, move and go to a place
  switch (action.type) {
    case 'select':
      return action.extend || state.isRangeMode
        ? extendTo(committed, action.position)
        : selectCell(committed, action.position)
    case 'start-block':
      return selectCell(committed, action.position)
    case 'drag-to':
      return extendTo(state, action.position)
    case 'move':
      return movedState(
        state,
        (from) => movedBy(from, action.rows, action.columns),
        action.extend,
      )
    case 'jump':
      return movedState(
        state,
        (from) => jumpedTo(from, action.target),
        action.extend,
      )
    case 'page':
      return movedState(
        state,
        (from) => movedBy(from, action.direction * PAGE_ROWS, 0),
        action.extend,
      )
    case 'select-all':
      return selectBlock(
        committed,
        rangeBetween(
          { row: 0, column: 0 },
          { row: SHEET_ROWS - 1, column: SHEET_COLUMNS - 1 },
        ),
      )
    case 'select-column':
      return selectBlock(
        committed,
        rangeBetween(
          { row: 0, column: action.column },
          { row: SHEET_ROWS - 1, column: action.column },
        ),
      )
    case 'select-row':
      return selectBlock(
        committed,
        rangeBetween(
          { row: action.row, column: 0 },
          { row: action.row, column: SHEET_COLUMNS - 1 },
        ),
      )
    case 'go-to':
      return wentTo(state, action.text)
    default:
      return null
  }
}

/**
 * Handles the actions that edit, copy, paste or clear.
 *
 * @param state - The sheet's state.
 * @param action - The action.
 * @returns The new state, or `null` when the action is not one of those.
 */
function reduceContent(
  state: SheetState,
  action: SheetAction,
): SheetState | null {
  // The actions that edit, copy, paste and clear
  switch (action.type) {
    case 'begin-edit':
      return beganEdit(state, action)
    case 'change-draft':
      return {
        ...state,
        edit: {
          draft: action.draft,
          kind: state.edit?.kind ?? 'edit',
          origin: state.edit?.origin ?? action.origin,
        },
        pasted: null,
        message: '',
      }
    case 'toggle-edit-kind':
      return state.edit === null
        ? state
        : {
            ...state,
            edit: {
              ...state.edit,
              kind: state.edit.kind === 'type' ? 'edit' : 'type',
            },
          }
    case 'commit':
      return commitThenMove(state, action.then)
    case 'cancel':
      return state.edit === null ? state : cancelledState(state)
    case 'clear':
      return clearedState(state, 'Cleared')
    case 'copy':
      return copiedState(state, action.text)
    case 'cut':
      return cutState(state, action.text)
    case 'paste':
      return pastedState(state, action.text)
    default:
      return null
  }
}

/**
 * Takes one action of the sheet and gives the state after it. Every change of the sheet goes through here: focus,
 * selecting and moving, typing and committing, clearing, copying and pasting.
 *
 * The specimen passes it to `useReducer`.
 *
 * @param state - The sheet's state.
 * @param action - What happened.
 * @returns The new state.
 *
 * @example
 * ```ts
 * sheetReducer(initialSheetState(), { type: 'move', rows: 1, columns: 0, extend: false }).active // => { row: 1, column: 0 }
 * ```
 */
export function sheetReducer(
  state: SheetState,
  action: SheetAction,
): SheetState {
  // The actions of the focus and of the marks come first, then the selection and the content
  switch (action.type) {
    case 'focus':
      return { ...state, hasFocus: true }
    case 'blur':
      return { ...state, hasFocus: false, isTabMoving: false }
    case 'escape':
      return {
        ...state,
        anchor: state.active,
        extent: state.active,
        isCopyMarked: false,
        pasted: null,
        recalculated: [],
        message: '',
      }
    case 'set-range-mode':
      return {
        ...state,
        isRangeMode: action.isOn,
        message: action.isOn
          ? 'Select range is on. Tap a cell, or drag over cells, to extend the selection from the active cell.'
          : 'Select range is off. A tap selects one cell again.',
      }
    default:
      return (
        reduceSelection(state, action) ?? reduceContent(state, action) ?? state
      )
  }
}
