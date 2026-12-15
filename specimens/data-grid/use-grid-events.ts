import { useRef } from 'react'
import type {
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  RefObject,
} from 'react'
import { flushSync } from 'react-dom'

import { isDataColumn } from './columns.ts'
import { isDoubleTap } from './double-tap.ts'
import type { Tap } from './double-tap.ts'
import { cellAddressOf, focusTabStop, isInEditor } from './grid-dom.ts'
import { cancelEdit, commitEdit, startEdit } from './grid-edit.ts'
import { pageSizeOf } from './grid-geometry.ts'
import {
  focusCell,
  isKeyHandled,
  isRepeatToIgnore,
  pressKey,
} from './grid-keys.ts'
import type { GridState, GridUpdate } from './grid-state.ts'

/** The code every browser gives a key press that went to an input method; Safari ends the composition before it says so. */
const INPUT_METHOD_KEY_CODE = 229

/** The handlers the grid's element takes. */
interface GridEvents {
  readonly onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  readonly onFocus: (event: FocusEvent<HTMLDivElement>) => void
  readonly onDoubleClick: (event: MouseEvent<HTMLDivElement>) => void
  readonly onPointerUp: (event: PointerEvent<HTMLDivElement>) => void
}

/**
 * Tells whether a key press is an input method's, which the page must leave to it: the Enter that ends a composition of
 * Japanese, Chinese or Korean text is no save.
 *
 * @param event - The key press.
 * @returns Whether an input method owns the press.
 */
function isComposition(event: KeyboardEvent<HTMLElement>): boolean {
  // The press's old numeric code is read through a type of its own: the browser's `keyCode` is marked deprecated, and
  // nothing else tells Safari's press that ended a composition
  const press: { readonly isComposing: boolean; readonly keyCode: number } =
    event.nativeEvent
  return press.isComposing || press.keyCode === INPUT_METHOD_KEY_CODE
}

/**
 * Gives the grid's element the handlers that read what a reader does: a key on a cell, a key in an editor, the focus
 * moving to a cell, a double click and a double tap. Each hands the grid a change (a plain function from a state to a
 * state, `grid-keys.ts` and `grid-edit.ts`) and, after a key, puts the keyboard focus on the cell the change made the
 * Tab stop.
 *
 * The specimen calls it once and puts the handlers on the element with the role of grid.
 *
 * @param state - The grid's state, which a key is judged by.
 * @param update - Hands the grid a change.
 * @param gridRef - The grid's element, which the focus is put in and the page size is read from.
 * @returns The handlers.
 *
 * @example
 * ```tsx
 * const events = useGridEvents(state, update, gridRef)
 * ```
 */
export function useGridEvents(
  state: GridState,
  update: (update: GridUpdate) => void,
  gridRef: RefObject<HTMLDivElement | null>,
): GridEvents {
  const lastTap = useRef<Tap | null>(null)

  const apply = (change: GridUpdate): void => {
    // The cell changes in the page before the focus goes to it: the render is done first
    flushSync(() => {
      update(change)
    })
    focusTabStop(gridRef.current)
  }

  const pressInEditor = (event: KeyboardEvent<HTMLDivElement>): void => {
    // An input method's key is the input method's
    if (isComposition(event)) {
      return
    }
    // Enter, F2 and Tab save the edit: a refused value stays open, and Tab does not leave while an editor is open
    if (['Enter', 'F2', 'Tab'].includes(event.key)) {
      event.preventDefault()
      // A held key saves once
      if (!event.repeat) {
        apply(commitEdit)
      }
      return
    }
    // Escape puts the old value back
    if (event.key === 'Escape') {
      event.preventDefault()
      apply(cancelEdit)
    }
  }

  const pressOnCell = (event: KeyboardEvent<HTMLDivElement>): void => {
    const press = {
      key: event.key,
      shiftKey: event.shiftKey,
      modKey: event.ctrlKey || event.metaKey,
      altKey: event.altKey,
    }
    // A key the grid does not take stays the page's: Tab leaves the grid, Escape leaves the stage, Control and C copies
    if (cellAddressOf(event.target) === null || !isKeyHandled(state, press)) {
      return
    }
    event.preventDefault()
    // Opening, turning over and sorting happen once for each press, however long the key is held
    if (event.repeat && isRepeatToIgnore(event.key)) {
      return
    }
    const { pageSize, viewportWidth } = scrollerSizesOf(gridRef.current)
    apply((current) => pressKey(current, press, pageSize, viewportWidth))
  }

  return {
    onKeyDown: (event): void => {
      // A key in an editor is the editor's; any other is a key on a cell
      if (isInEditor(event.target)) {
        pressInEditor(event)
        return
      }
      pressOnCell(event)
    },
    onFocus: (event): void => {
      const address = cellAddressOf(event.target)
      // The one Tab stop follows the focus, whether a key, a click or a tap put it there
      if (address !== null) {
        update((current) => focusCell(current, address))
      }
    },
    onDoubleClick: (event): void => {
      const address = cellAddressOf(event.target)
      // Only a cell of a record that has an editor opens one
      if (
        address !== null &&
        address.rowId !== null &&
        isDataColumn(address.columnId)
      ) {
        const { rowId, columnId } = address
        update((current) => startEdit(current, rowId, columnId))
      }
    },
    onPointerUp: (event): void => {
      // A mouse has its double click; only a finger needs its taps counted
      if (event.pointerType !== 'touch') {
        return
      }
      const address = cellAddressOf(event.target)
      // A tap outside the cells of records is no tap on a cell
      if (
        address === null ||
        address.rowId === null ||
        !isDataColumn(address.columnId)
      ) {
        lastTap.current = null
        return
      }
      const { rowId, columnId } = address
      const tap = { cell: `${rowId}/${columnId}`, time: event.timeStamp }
      // The second tap of a double tap opens the editor, and the first only waits for it
      if (isDoubleTap(lastTap.current, tap)) {
        lastTap.current = null
        update((current) => startEdit(current, rowId, columnId))
        return
      }
      lastTap.current = tap
    },
  }
}

/**
 * Reads what a key press needs of the scroller: how many rows Page Up and Page Down jump, and how wide it is, from
 * which a resize by the keyboard knows the widths the grid draws.
 *
 * @param grid - The scroller, none before the page has drawn it.
 * @returns The rows of a page, and the width inside its border; none before the page has drawn it.
 */
function scrollerSizesOf(grid: HTMLElement | null): {
  readonly pageSize: number
  readonly viewportWidth: number | null
} {
  // Before the page has drawn the scroller a page is one row, and the widths are the ones set
  return grid === null
    ? { pageSize: pageSizeOf(0), viewportWidth: null }
    : {
        pageSize: pageSizeOf(grid.clientHeight),
        viewportWidth: grid.clientWidth,
      }
}
