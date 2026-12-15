import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement } from 'react'

import { handFocus, handFocusWherePressed } from '../shared/hand-focus.ts'
import { NextLevelIcon } from '../shared/popup-icons.tsx'

import {
  COLUMN_CLASS,
  COLUMN_NOTE_CLASS,
  END_FADE_CLASS,
  HELD_ROW_CLASS,
  LOCKED_WORD_CLASS,
  PREVIEW_CLASS,
  ROW_CHEVRON_CLASS,
  ROW_CLASS,
  ROW_NAME_CLASS,
  SPINNER_CLASS,
  START_FADE_CLASS,
  STRIP_CLASS,
  STRIP_FRAME_CLASS,
  TURNING_SPINNER_CLASS,
} from './class-names.ts'
import {
  FOCUS_MOVES,
  LOADING_MS,
  chooseRow,
  columnsOf,
  finishLoading,
  initialColumnViewState,
  isChoosable,
  loadingFolderOf,
  moveFocus,
} from './column-model.ts'
import type { Column, ColumnViewState, TreeNode } from './column-model.ts'
import { edgesWithMoreOf, scrollLeftFor } from './column-scroll.ts'

/** How a row stands in its column: chosen in the focused column, chosen in another, or neither. */
type RowLook = 'active' | 'path' | undefined

/** What a reader's move hands the focus by: a key rings the row it reaches, a press does not. */
type MoveInput = 'key' | 'press'

/**
 * Why a press on a row may scroll the strip under the pointer, which the press sweep reads (`DESIGN.md`, "Specimens"):
 * the scroll is check 5 of the entry, and `tests/site/column-view.spec.ts` holds it.
 */
const SCROLLS_BY_DESIGN =
  'choosing a row opens or closes the columns after it, and the view scrolls to keep the newest column in sight'

/** What {@link ColumnRow} draws. */
interface ColumnRowProps {
  readonly node: TreeNode
  /** Its look: `active`, `path` or none. */
  readonly look: RowLook
  /** Whether the row is the view's one Tab stop. */
  readonly isTabStop: boolean
  /** Chooses the row, on a press or a tap; none for a sample of the key. */
  readonly onChoose?: () => void
  /** The look a sample of the key holds the row in, which the live row takes from the pointer or the keyboard. */
  readonly held?: keyof typeof HELD_ROW_CLASS
}

/**
 * A row of a column: its name, and a chevron for a folder or the word Locked for a locked one. The live view and the
 * key's samples both draw it, so that a sample looks like the live row in the same state.
 *
 * @param props - The row, its look, whether it is the Tab stop, what a press does and the look a sample holds.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <ColumnRow isTabStop look="active" node={node} onChoose={choose} />
 * ```
 */
export function ColumnRow({
  node,
  look,
  isTabStop,
  onChoose,
  held,
}: ColumnRowProps): ReactElement {
  const isLocked = !isChoosable(node)
  return (
    <div
      aria-disabled={isLocked ? true : undefined}
      aria-selected={look !== undefined}
      className={
        held === undefined ? ROW_CLASS : `${ROW_CLASS} ${HELD_ROW_CLASS[held]}`
      }
      data-chosen={look}
      data-row-id={node.id}
      data-scrolls-by-design={
        onChoose === undefined ? undefined : SCROLLS_BY_DESIGN
      }
      onClick={isLocked ? undefined : onChoose}
      onMouseDown={isLocked ? keepFocusWhereItIs : undefined}
      role="option"
      tabIndex={tabIndexOf(isLocked, isTabStop)}
    >
      <span className={ROW_NAME_CLASS}>{node.name}</span>
      <RowEnd isLocked={isLocked} node={node} />
    </div>
  )
}

/**
 * Gives a row's place on the Tab path: the view's one stop, a row the focus reaches by the arrows, or, for a locked
 * row, none at all, so that a press on it takes no focus.
 *
 * @param isLocked - Whether the row is a locked folder.
 * @param isTabStop - Whether the row is the view's one Tab stop.
 * @returns `0`, `-1`, or none for a locked row.
 */
function tabIndexOf(isLocked: boolean, isTabStop: boolean): number | undefined {
  // A locked row takes no focus at all; the others take it from the arrows, and one of them from Tab
  if (isLocked) {
    return undefined
  }
  return isTabStop ? 0 : -1
}

/**
 * Keeps the focus where it is on a press of a locked row: the row takes neither the focus nor the press, and the strip
 * around it would otherwise take the focus and leave the arrows in another column than the one pressed.
 *
 * @param event - The press.
 */
function keepFocusWhereItIs(event: MouseEvent<HTMLDivElement>): void {
  event.preventDefault()
}

/**
 * The end of a row: the word Locked for a locked folder, a chevron for another folder, nothing for a file.
 *
 * @param props - The row and whether it is locked.
 * @returns The mark, or nothing.
 */
function RowEnd({
  node,
  isLocked,
}: {
  readonly node: TreeNode
  readonly isLocked: boolean
}): ReactElement | null {
  // A locked folder says so in a word; another folder shows that it opens a column
  if (isLocked) {
    return <span className={LOCKED_WORD_CLASS}>Locked</span>
  }
  return node.kind === 'folder' ? (
    <NextLevelIcon className={ROW_CHEVRON_CLASS} />
  ) : null
}

/** What {@link ColumnBody} draws. */
interface ColumnBodyProps {
  readonly column: Column
  /** The id of the column's chosen row, if it has one. */
  readonly chosenId: string | undefined
  /** Whether the focus is in this column, which lights its chosen row and puts the Tab stop on it. */
  readonly isFocused: boolean
  /** Chooses a row of the column; none for a sample of the key. */
  readonly onChoose?: (id: string) => void
  /**
   * Whether the column is the live view's: its chosen row is then the Tab stop where the focus is, and a column that loads
   * shows its spinner turning; a sample's takes no Tab and stands still.
   */
  readonly isLive?: boolean
}

/**
 * What a column holds: its rows, the words of an empty folder, the spinner of a folder whose rows are on their way, or
 * the preview of a chosen file. The live view and the key's samples both draw it.
 *
 * @param props - The column, its chosen row, whether the focus is in it, what a press does and whether it is live.
 * @returns The column's content.
 *
 * @example
 * ```tsx
 * <ColumnBody chosenId="projects" column={column} isFocused onChoose={choose} />
 * ```
 */
export function ColumnBody({
  column,
  chosenId,
  isFocused,
  onChoose,
  isLive = false,
}: ColumnBodyProps): ReactElement {
  // A column of rows lists them; the other three say what stands in place of rows
  if (column.kind !== 'rows') {
    return <ColumnNote column={column} isLive={isLive} />
  }
  return (
    <>
      {column.rows.map((node) => (
        <ColumnRow
          isTabStop={isLive && isFocused && node.id === chosenId}
          key={node.id}
          look={lookOf(node.id === chosenId, isFocused)}
          node={node}
          onChoose={
            onChoose === undefined
              ? undefined
              : (): void => {
                  onChoose(node.id)
                }
          }
        />
      ))}
    </>
  )
}

/**
 * Gives a row's look from whether it is chosen and whether the focus is in its column.
 *
 * @param isChosen - Whether the row is its column's chosen row.
 * @param isFocused - Whether the focus is in its column.
 * @returns `active`, `path` or none.
 */
function lookOf(isChosen: boolean, isFocused: boolean): RowLook {
  // Only a chosen row has a look of its own, lit where the focus is
  if (!isChosen) {
    return undefined
  }
  return isFocused ? 'active' : 'path'
}

/**
 * The words of a column that holds no row: an empty folder, a folder still loading, or the preview of a file.
 *
 * @param props - The column, and whether its spinner turns.
 * @returns The words.
 */
function ColumnNote({
  column,
  isLive,
}: {
  readonly column: Exclude<Column, { readonly kind: 'rows' }>
  readonly isLive: boolean
}): ReactElement {
  // A file shows its preview; an empty folder and a loading one say what they are
  if (column.kind === 'preview') {
    return (
      <div className={PREVIEW_CLASS}>
        <span className="font-semibold text-neutral-50">
          {column.file.name}
        </span>
        <span className="text-neutral-300">{column.file.detail}</span>
      </div>
    )
  }
  return column.kind === 'empty' ? (
    <p className={COLUMN_NOTE_CLASS}>This folder is empty.</p>
  ) : (
    <p className={COLUMN_NOTE_CLASS}>
      <span
        aria-hidden="true"
        className={isLive ? TURNING_SPINNER_CLASS : SPINNER_CLASS}
      />
      Loading…
    </p>
  )
}

/**
 * The live column view: a strip of columns of a made-up file tree, one Tab stop, which the arrow keys walk (up and down
 * inside a column, right into the next, left back to the row they came from), and a press or a tap chooses a row. After
 * each move the strip scrolls to keep the newest column whole in sight ({@link scrollLeftFor}) and fades each edge past
 * which columns lie, and a folder whose rows come slowly shows its spinner for {@link LOADING_MS} the first time.
 *
 * `States.tsx` draws it once, over the key of states.
 *
 * @returns The strip in its frame.
 *
 * @example
 * ```tsx
 * <ColumnStrip />
 * ```
 */
export function ColumnStrip(): ReactElement {
  const [state, setState] = useState<ColumnViewState>(initialColumnViewState)
  const [edges, setEdges] = useState({ start: false, end: false })
  const stripRef = useRef<HTMLDivElement>(null)
  const pendingFocus = useRef<MoveInput | null>(null)
  const columns = columnsOf(state)
  const loadingId = loadingFolderOf(state)

  // The rows of a folder that loads slowly come a moment after it is chosen; the one timer stops when the choice moves
  // on or the page goes
  useEffect(() => {
    // Nothing is on its way, so there is no timer to start
    if (loadingId === null) {
      return undefined
    }
    const timer = setTimeout(() => {
      setState((current) => finishLoading(current, loadingId))
    }, LOADING_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [loadingId])

  // After each move the strip keeps the newest and the focused column whole in sight, and a move the reader made takes
  // the focus to the new Tab stop, before the screen is painted
  useLayoutEffect(() => {
    const strip = stripRef.current
    // The strip is on the page once React has drawn it
    if (strip === null) {
      return
    }
    revealColumns(strip, state.focusColumn)
    setEdges(edgesWithMoreOf(strip))
    handFocusAfterMove(strip, pendingFocus.current)
    pendingFocus.current = null
  }, [state])

  // The strip's width follows the window, and a narrower strip must still show the newest column
  useEffect(() => {
    const strip = stripRef.current
    // The strip is on the page once React has drawn it
    if (strip === null) {
      return undefined
    }
    const observer = new ResizeObserver(() => {
      revealColumns(strip, Number(strip.dataset.focusColumn ?? 0))
      setEdges(edgesWithMoreOf(strip))
    })
    observer.observe(strip)
    return (): void => {
      observer.disconnect()
    }
  }, [])

  const move = (next: ColumnViewState, input: MoveInput): void => {
    // A key that moves nothing (Up at the top, Right from a file) leaves the focus where it is
    if (next === state) {
      return
    }
    pendingFocus.current = input
    setState(next)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = FOCUS_MOVES.get(event.key)
    // Only the four arrows move, without a modifier; every other key stays the page's
    if (step === undefined || event.altKey || event.metaKey || event.ctrlKey) {
      return
    }
    event.preventDefault()
    move(moveFocus(state, step), 'key')
  }

  return (
    <div className={STRIP_FRAME_CLASS}>
      <div
        aria-label="Files"
        className={STRIP_CLASS}
        data-column-strip=""
        data-focus-column={state.focusColumn}
        onKeyDown={onKeyDown}
        onScroll={(event): void => {
          setEdges(edgesWithMoreOf(event.currentTarget))
        }}
        ref={stripRef}
        role="group"
        tabIndex={-1}
      >
        {/* A column is its place on the path, so its place is its key */}
        {columns.map((column, index) => (
          <div
            aria-busy={column.kind === 'loading' ? true : undefined}
            aria-label={column.name}
            className={COLUMN_CLASS}
            data-column-index={index}
            key={index}
            role={column.kind === 'rows' ? 'listbox' : 'group'}
          >
            <ColumnBody
              chosenId={state.path[index]}
              column={column}
              isFocused={index === state.focusColumn}
              isLive
              onChoose={(id): void => {
                move(chooseRow(state, index, id), 'press')
              }}
            />
          </div>
        ))}
      </div>
      <span
        aria-hidden="true"
        className={START_FADE_CLASS}
        data-shown={edges.start ? '' : undefined}
        data-strip-fade="start"
      />
      <span
        aria-hidden="true"
        className={END_FADE_CLASS}
        data-shown={edges.end ? '' : undefined}
        data-strip-fade="end"
      />
    </div>
  )
}

/**
 * Scrolls the strip so that its newest column is whole in sight, and its focused column too, clear of the fade, where
 * both fit.
 *
 * @param strip - The strip.
 * @param focusColumn - The column that holds the focus.
 */
function revealColumns(strip: HTMLElement, focusColumn: number): void {
  const columns = strip.querySelectorAll<HTMLElement>('[data-column-index]')
  const focused = columns[focusColumn]
  const newest = columns[columns.length - 1]
  // Both are drawn once React has drawn the columns
  if (focused === undefined || newest === undefined) {
    return
  }
  strip.scrollLeft = scrollLeftFor({
    focusedLeft: focused.offsetLeft,
    focusedWidth: focused.offsetWidth,
    newestRight: newest.offsetLeft + newest.offsetWidth,
    clientWidth: strip.clientWidth,
  })
}

/**
 * Hands the focus to the strip's Tab stop after a move the reader made: with the keyboard's ring after a key, and as a
 * press leaves it after a press; the strip has scrolled already, so the focus scrolls nothing.
 *
 * @param strip - The strip.
 * @param input - What made the move, or `null` when no move of the reader's is waiting (the view opening, a folder
 * whose rows have come).
 */
function handFocusAfterMove(strip: HTMLElement, input: MoveInput | null): void {
  // The view opens, and a folder's rows come, without taking the focus
  if (input === null) {
    return
  }
  const stop = strip.querySelector<HTMLElement>('[role="option"][tabindex="0"]')
  // A key rings the row it reaches; a press leaves the ring to the browser's reading of the press
  if (input === 'key') {
    handFocus(stop, { preventScroll: true })
    return
  }
  handFocusWherePressed(stop)
}
