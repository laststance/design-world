import { useEffect, useRef } from 'react'
import type { ActionDispatch, KeyboardEvent, ReactElement } from 'react'

import { handFocusWherePressed } from '../shared/hand-focus.ts'
import { PreviousLevelIcon, NextLevelIcon } from '../shared/popup-icons.tsx'

import {
  EMPTY_NOTE,
  FIRST_LIST_NAME,
  LOADING_NOTE,
  SAMPLE_TREE,
  actionForKey,
  backWordsOf,
  findNode,
  hasNextLevel,
} from './cascader-model.ts'
import type {
  CascaderAction,
  CascaderColumn,
  CascaderNode,
  CascaderState,
} from './cascader-model.ts'
import {
  BACK_BUTTON_CLASS,
  COLUMN_CLASS,
  COLUMN_NOTE_CLASS,
  COLUMNS_ROW_CLASS,
  DRILL_LIST_CLASS,
  LEVEL_TITLE_CLASS,
  NEXT_ARROW_CLASS,
  OPTION_CLASS,
  UNAVAILABLE_WORD_CLASS,
} from './class-names.ts'

/** The layouts of the panel: every column side by side, or one list at a time with a back button. */
type Layout = 'columns' | 'drill'

/** What {@link ColumnList} draws. */
interface ColumnListProps {
  /** Every column the open options lead to, left to right. */
  readonly columns: readonly CascaderColumn[]
  /** The cascader's state: the chosen path, the open options and the option that has the keyboard. */
  readonly state: CascaderState
  /** Moves the cascader on. */
  readonly dispatch: ActionDispatch<[action: CascaderAction]>
  /** How the panel lays the columns out. */
  readonly layout: Layout
}

/** What {@link OptionRow} draws. */
interface OptionRowProps {
  /** The option. */
  readonly node: CascaderNode
  /** The options of the column it stands in. */
  readonly column: readonly CascaderNode[]
  /** The column's place, counted from 0. */
  readonly depth: number
  /** The cascader's state. */
  readonly state: CascaderState
  /** Moves the cascader on. */
  readonly dispatch: ActionDispatch<[action: CascaderAction]>
  /** How the panel lays the columns out. */
  readonly layout: Layout
}

/**
 * Names a column for assistive technology: the first one lists the places, each next one the places in the option that
 * opened it.
 *
 * @param column - The column.
 * @returns The column's name.
 */
function nameOfColumn(column: CascaderColumn): string {
  // The first column has no parent option to name it by
  if (column.parentId === null) {
    return FIRST_LIST_NAME
  }
  return `Places in ${findNode(SAMPLE_TREE, column.parentId)?.label ?? 'the option'}`
}

/**
 * One option of a column: a button-like row that opens the next level or chooses an end point by press, touch, Enter
 * and Space, and moves by the arrow keys. The one that has the keyboard (`focusId`) is the one Tab stop of the panel.
 *
 * @param props - The option, its column and the cascader's state.
 * @returns The option.
 */
function OptionRow({
  node,
  column,
  depth,
  state,
  dispatch,
  layout,
}: OptionRowProps): ReactElement {
  const isOpen = state.trail.includes(node.id)
  const isChosen = state.committed.includes(node.id)
  const act = (key: string): boolean => {
    const action = actionForKey(key, { column, node, depth, layout })
    // A key that means nothing here stays the browser's
    if (action === null) {
      return false
    }
    dispatch(action)
    return true
  }
  const press = (event: KeyboardEvent<HTMLDivElement>): void => {
    // The key's action is taken, and the browser's own (a scroll, a back) is not
    if (act(event.key)) {
      event.preventDefault()
    }
  }
  return (
    <div
      aria-disabled={node.isDisabled === true ? true : undefined}
      aria-selected={isChosen}
      className={OPTION_CLASS}
      data-expanded={isOpen ? '' : undefined}
      data-option-id={node.id}
      onClick={() => {
        act('Enter')
      }}
      onFocus={() => {
        // A press or a Tab that put the keyboard here tells the state
        if (state.focusId !== node.id) {
          dispatch({ type: 'focus', id: node.id })
        }
      }}
      onKeyDown={press}
      role="option"
      tabIndex={state.focusId === node.id ? 0 : -1}
    >
      <span>
        {node.label}
        {hasNextLevel(node) && node.isDisabled !== true ? (
          <span className="sr-only">, has places inside</span>
        ) : null}
      </span>
      {node.isDisabled === true ? (
        <span className={UNAVAILABLE_WORD_CLASS}>Unavailable</span>
      ) : hasNextLevel(node) ? (
        <span aria-hidden="true" className={NEXT_ARROW_CLASS}>
          <NextLevelIcon />
        </span>
      ) : null}
    </div>
  )
}

/**
 * One column: a list of options, or a word that says it is on its way or has nothing to list.
 *
 * @param props - The column and the cascader's state.
 * @returns The column.
 */
function ColumnView({
  column,
  depth,
  state,
  dispatch,
  layout,
  className,
}: Omit<OptionRowProps, 'node' | 'column'> & {
  readonly column: CascaderColumn
  readonly className: string
}): ReactElement {
  // A column that waits or is empty shows a word where its options would be
  if (column.status !== 'ready') {
    return (
      <div className={className} data-column-status={column.status}>
        <p className={COLUMN_NOTE_CLASS} role="status">
          {column.status === 'loading' ? LOADING_NOTE : EMPTY_NOTE}
        </p>
      </div>
    )
  }
  return (
    <div aria-label={nameOfColumn(column)} className={className} role="listbox">
      {column.nodes.map((node) => (
        <OptionRow
          column={column.nodes}
          depth={depth}
          dispatch={dispatch}
          key={node.id}
          layout={layout}
          node={node}
          state={state}
        />
      ))}
    </div>
  )
}

/**
 * The inside of the cascader's panel: the columns of the open options. In the columns layout every column stands side
 * by side; in the drill layout, the one of a phone, only the last one shows, under the name of the level and a Back
 * button that returns to the level before. The keyboard follows the cascader's state: when the option that has it
 * changes, the panel gives it the focus.
 *
 * Both layouts of the specimen render it inside their popup.
 *
 * @param props - The columns, the state, the dispatcher and the layout.
 * @returns The panel's content.
 *
 * @example
 * ```tsx
 * <ColumnList columns={columnsOf([], [])} dispatch={dispatch} layout="columns" state={state} />
 * ```
 */
export function ColumnList({
  columns,
  state,
  dispatch,
  layout,
}: ColumnListProps): ReactElement {
  const rootRef = useRef<HTMLDivElement>(null)
  const { focusId } = state
  // The option that has the keyboard takes the focus, so that arrows and presses lead the reader through the columns
  useEffect(() => {
    // Nothing has the keyboard while the panel rests
    if (focusId === null) {
      return
    }
    // A press scrolls nothing: the panel's first option lay above the window of a phone's stage, and Firefox scrolled
    // the page around the stage 358px up to it (#850); a key still brings the option into view
    handFocusWherePressed(
      rootRef.current?.querySelector<HTMLElement>(
        `[data-option-id="${focusId}"]`,
      ),
    )
  }, [focusId, columns.length])
  // The drill layout shows the last column only, with its way back
  if (layout === 'drill') {
    const last = columns.at(-1)
    const parent = columns.at(-2)
    const parentName =
      parent === undefined
        ? ''
        : findNode(SAMPLE_TREE, parent.parentId ?? '')?.label
    return (
      <div ref={rootRef}>
        {last === undefined || last.parentId === null ? (
          <p className={LEVEL_TITLE_CLASS}>{FIRST_LIST_NAME}</p>
        ) : (
          <>
            <button
              className={BACK_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'up' })
              }}
              type="button"
            >
              <PreviousLevelIcon />
              {backWordsOf(
                parentName === undefined || parentName === ''
                  ? FIRST_LIST_NAME
                  : parentName,
              )}
            </button>
            <p className={LEVEL_TITLE_CLASS}>
              {findNode(SAMPLE_TREE, last.parentId)?.label}
            </p>
          </>
        )}
        {last === undefined ? null : (
          <ColumnView
            className={DRILL_LIST_CLASS}
            column={last}
            depth={columns.length - 1}
            dispatch={dispatch}
            layout={layout}
            state={state}
          />
        )}
      </div>
    )
  }
  return (
    <div className={COLUMNS_ROW_CLASS} ref={rootRef}>
      {columns.map((column, depth) => (
        <ColumnView
          className={COLUMN_CLASS}
          column={column}
          depth={depth}
          dispatch={dispatch}
          key={column.parentId ?? 'first'}
          layout={layout}
          state={state}
        />
      ))}
    </div>
  )
}
