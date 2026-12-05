/**
 * What the grid's components ask of the page: which cell an event came from, and which cell holds the grid's one Tab
 * stop. The model knows no DOM, so the little that touches it is here.
 */
import { isGridColumnId } from './columns.ts'
import type { CellAddress } from './grid-state.ts'

/** The selector of a cell, as the components mark it. */
const CELL_SELECTOR = '[data-cell]'

/** The selector of the editor of the cell that is being edited. */
const EDITOR_SELECTOR = '[data-editor]'

/** The selector of the one cell that is a Tab stop: the roving `tabindex="0"`. */
const TAB_STOP_SELECTOR = '[data-cell][tabindex="0"]'

/**
 * Finds the cell an event came from, by the `data-row-id` and `data-column-id` the cell carries.
 *
 * The grid's focus, key, double click and tap handlers call it.
 *
 * @param target - The event's target.
 * @returns The cell's address, or `null` when the target is outside every cell (the grid's own scroller, a placeholder).
 *
 * @example
 * ```ts
 * cellAddressOf(event.target) // => { rowId: 'PT-0001', columnId: 'item' }
 * ```
 */
export function cellAddressOf(target: EventTarget | null): CellAddress | null {
  const cell = target instanceof Element ? target.closest(CELL_SELECTOR) : null
  const columnId =
    cell instanceof HTMLElement ? cell.dataset.columnId : undefined
  // A target outside the cells, or a cell that names no column of the grid
  if (
    !(cell instanceof HTMLElement) ||
    columnId === undefined ||
    !isGridColumnId(columnId)
  ) {
    return null
  }
  return { rowId: cell.dataset.rowId ?? null, columnId }
}

/**
 * Tells whether an event came from the editor of a cell, whose keys are its own.
 *
 * @param target - The event's target.
 * @returns Whether the target is the editor or inside it.
 *
 * @example
 * ```ts
 * isInEditor(event.target) // => true while a field of a cell has the focus
 * ```
 */
export function isInEditor(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(EDITOR_SELECTOR) !== null
}

/**
 * Puts the keyboard focus on the cell that is the grid's Tab stop, and so on the cell a key has just moved to, once the
 * page has drawn it. It does not scroll: the grid scrolls the cell into view itself, under its sticky header.
 *
 * The key handler calls it after the state was drawn. An editor that is open keeps the focus.
 *
 * @param grid - The grid's element.
 *
 * @example
 * ```ts
 * focusTabStop(gridRef.current)
 * ```
 */
export function focusTabStop(grid: HTMLElement | null): void {
  // An open editor holds the focus itself
  if (grid?.querySelector(EDITOR_SELECTOR) !== null) {
    return
  }
  grid
    ?.querySelector<HTMLElement>(TAB_STOP_SELECTOR)
    ?.focus({ preventScroll: true })
}

/**
 * Hands the keyboard focus from an element inside a cell to the cell itself.
 *
 * A check box inside a cell calls it when it takes the focus (a mouse press on it does), so that the focus stays on the
 * cell the grid's keys move from.
 *
 * @param element - The element that took the focus.
 *
 * @example
 * ```ts
 * focusCellOf(event.currentTarget)
 * ```
 */
export function focusCellOf(element: Element): void {
  element.closest<HTMLElement>(CELL_SELECTOR)?.focus({ preventScroll: true })
}
