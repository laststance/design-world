import { useEffectEvent, useLayoutEffect, useState } from 'react'
import type { RefObject, UIEvent } from 'react'
import { flushSync } from 'react-dom'

import { ROW_HEIGHT_PX, isDataColumn } from './columns.ts'
import type { ColumnDefinition } from './columns.ts'
import {
  columnLayoutOf,
  columnLeft,
  hasMoreToTheRight,
  pinnedLeft,
  pinnedWidthOf,
  scrollLeftToReveal,
  scrollTopToReveal,
} from './grid-geometry.ts'
import { rowIndexOf } from './grid-state.ts'
import type { GridState } from './grid-state.ts'

/** The height of the scroller before the page has measured it: 26 rem at the root size of 16 px. */
const INITIAL_HEIGHT_PX = 416

/**
 * How far the scroller is scrolled, as the page draws it: the first row on screen, the height, and whether columns lie
 * past the right edge.
 */
interface Viewport {
  /** The place of the row at the top of the body, as a whole number of rows; the window is drawn from it. */
  readonly topRow: number
  /** The scroller's height in CSS pixels, without its border and its scroll bar. */
  readonly heightPx: number
  /** Whether columns lie past the right edge, which the grid then fades. */
  readonly hasMoreRight: boolean
  /** The scroller's width in CSS pixels, without its border and its scroll bar; none until the page has measured it. */
  readonly widthPx: number | null
}

/** What {@link useGridScroll} gives the grid. */
interface GridScroll {
  readonly viewport: Viewport
  /** The scroller's `scroll` handler. */
  readonly onScroll: (event: UIEvent<HTMLDivElement>) => void
}

/**
 * Reads the viewport from the scroller, and keeps the viewport it had when nothing the page draws from it has changed,
 * so that a scroll inside one row does not draw the grid again.
 *
 * @param grid - The scroller's element.
 * @param current - The viewport so far.
 * @returns The viewport the scroller has now.
 */
function viewportOf(grid: HTMLElement, current: Viewport): Viewport {
  const topRow = Math.floor(grid.scrollTop / ROW_HEIGHT_PX)
  const hasMoreRight = hasMoreToTheRight(grid)
  return current.topRow === topRow &&
    current.heightPx === grid.clientHeight &&
    current.hasMoreRight === hasMoreRight &&
    current.widthPx === grid.clientWidth
    ? current
    : {
        topRow,
        heightPx: grid.clientHeight,
        hasMoreRight,
        widthPx: grid.clientWidth,
      }
}

/**
 * Follows the scroller: which rows are on screen, so that the grid draws only those and a few more, whether columns lie
 * past its right edge, and the scroll that keeps the focused cell in view when a key, a click or a sort moves it, under
 * the sticky header and beside the pinned columns. A scroll that the page makes is drawn at once, before the screen is
 * painted, so that no gap shows.
 *
 * The specimen calls it once and puts the scroller's `scroll` handler on the grid's element.
 *
 * @param state - The grid's state, which says where the focused cell stands.
 * @param columns - The shown data columns.
 * @param gridRef - The scroller's element.
 * @returns The viewport the rows are drawn for, and the scroll handler.
 *
 * @example
 * ```tsx
 * const { viewport, onScroll } = useGridScroll(state, columns, gridRef)
 * ```
 */
export function useGridScroll(
  state: GridState,
  columns: readonly ColumnDefinition[],
  gridRef: RefObject<HTMLDivElement | null>,
): GridScroll {
  const [viewport, setViewport] = useState<Viewport>({
    topRow: 0,
    heightPx: INITIAL_HEIGHT_PX,
    hasMoreRight: false,
    widthPx: null,
  })
  const focusIndex = rowIndexOf(state, state.focus.rowId)

  const reveal = useEffectEvent((): void => {
    const grid = gridRef.current
    const { columnId } = state.focus
    // The scroller is there once the page has drawn it
    if (grid === null) {
      return
    }
    // The header is always on screen, so only a cell of a record scrolls down to be seen
    const top =
      focusIndex === 0
        ? grid.scrollTop
        : scrollTopToReveal(focusIndex - 1, grid.scrollTop, grid.clientHeight)
    // The columns as the grid draws them, from the scroller's width the render used: narrowed on a phone, beside a first
    // column that stays pinned
    const { widths, isFirstPinned } = columnLayoutOf(
      viewport.widthPx,
      columns,
      state.readerWidths,
      state.isFirstPinned,
    )
    const left = isDataColumn(columnId)
      ? scrollLeftToReveal({
          left: columnLeft(columns, widths, columnId),
          width: widths[columnId],
          isPinned:
            pinnedLeft(columnId, columns[0]?.id, isFirstPinned) !== null,
          scrollLeft: grid.scrollLeft,
          viewportWidth: grid.clientWidth,
          pinnedWidth: pinnedWidthOf(columns, widths, isFirstPinned),
          contentWidth: grid.scrollWidth,
        })
      : grid.scrollLeft
    // A cell already on screen needs no scroll
    if (top !== grid.scrollTop || left !== grid.scrollLeft) {
      grid.scrollTop = top
      grid.scrollLeft = left
      setViewport((current) => viewportOf(grid, current))
    }
  })

  // The scroller's sizes change with the window's width
  useLayoutEffect(() => {
    const grid = gridRef.current
    // The scroller is there once the page has drawn it
    if (grid === null) {
      return undefined
    }
    // The widths the grid draws follow the scroller's width: they change in the frame the scroller does, never one late
    const observer = new ResizeObserver(() => {
      flushSync(() => {
        setViewport((current) => viewportOf(grid, current))
      })
    })
    observer.observe(grid)
    return (): void => {
      observer.disconnect()
    }
  }, [gridRef])

  // The scroller's sizes are known once it is on the page, and a column hidden, shown or resized changes what lies past
  // the right edge with no scroll and no change of the scroller; so does a new width of the scroller, after the columns
  // it narrows or widens are drawn (the observer read the edge before they were)
  useLayoutEffect(() => {
    const grid = gridRef.current
    // The scroller is there once the page has drawn it
    if (grid !== null) {
      setViewport((current) => viewportOf(grid, current))
    }
  }, [gridRef, columns, state.readerWidths, viewport.widthPx])

  // The cell the focus moved to is scrolled into view; a scroll by the reader does not move it back
  useLayoutEffect(() => {
    reveal()
  }, [focusIndex, state.focus.columnId])

  return {
    viewport,
    onScroll: (event): void => {
      const grid = event.currentTarget
      setViewport((current) => viewportOf(grid, current))
    },
  }
}
