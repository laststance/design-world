import type { CellPosition } from './cell-address.ts'
import type { KeyPress } from './sheet-state.ts'

/**
 * Reads the place of the cell that an element is, or is inside.
 *
 * The grid's pointer handlers call it with what a press landed on.
 *
 * @param element - An element of the page, or `null`.
 * @returns The cell's place, or `null` when the element is in no cell (a header, the editor of the formula bar, outside the grid).
 *
 * @example
 * ```ts
 * positionOfCell(document.querySelector('[data-cell="B2"]')) // => { row: 1, column: 1 }
 * ```
 */
export function positionOfCell(element: Element | null): CellPosition | null {
  const cell = element?.closest<HTMLElement>('[data-cell]')
  const row = Number(cell?.dataset.row)
  const column = Number(cell?.dataset.column)
  // A cell carries its place in two numbers; anything else is no cell
  return cell === null ||
    cell === undefined ||
    Number.isNaN(row) ||
    Number.isNaN(column)
    ? null
    : { row, column }
}

/**
 * Finds the element of a cell.
 *
 * @param root - The element that holds the grid, or `null` before the grid is on the page.
 * @param position - The cell's place.
 * @returns The cell's element, or `null` when there is none.
 *
 * @example
 * ```ts
 * cellElementOf(gridElement, { row: 1, column: 1 })?.dataset.cell // => 'B2'
 * ```
 */
export function cellElementOf(
  root: ParentNode | null,
  position: CellPosition,
): HTMLElement | null {
  return (
    root?.querySelector<HTMLElement>(
      `[data-cell][data-row="${String(position.row)}"][data-column="${String(position.column)}"]`,
    ) ?? null
  )
}

/**
 * Finds the cell that stands under a point of the screen, which a drag follows: a finger's events all go to the cell it
 * went down on, so the cell under the finger is asked of the page.
 *
 * @param point - The point, in the page's pixels from the top left of the window.
 * @returns The cell's place, or `null` when the point is over no cell.
 *
 * @example
 * ```ts
 * cellAtPoint({ x: 120, y: 200 }) // => { row: 2, column: 1 }
 * ```
 */
export function cellAtPoint(point: {
  readonly x: number
  readonly y: number
}): CellPosition | null {
  return positionOfCell(document.elementFromPoint(point.x, point.y))
}

/**
 * Reads a key press from the browser's event, in the shape the sheet's key rules take.
 *
 * The grid's and the editor's key handlers call it before they ask {@link gridKeyAction} or {@link editorKeyAction}.
 *
 * @param event - The keyboard event.
 * @returns The key and the modifier keys held, and whether an input method is composing.
 *
 * @example
 * ```ts
 * keyPressOf(reactEvent).key // => 'ArrowDown'
 * ```
 */
export function keyPressOf(event: {
  readonly key: string
  readonly shiftKey: boolean
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly altKey: boolean
  readonly nativeEvent: { readonly isComposing: boolean }
}): KeyPress {
  return {
    key: event.key,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
    isComposing: event.nativeEvent.isComposing,
  }
}

/**
 * Tells whether an element is one of the two places a cell is edited in: the editor inside the cell and the formula
 * bar. The focus moving between them leaves the edit open.
 *
 * @param target - The element the focus moves to, or `null` when it leaves the page.
 * @returns Whether it is the editor of a cell or the formula bar.
 *
 * @example
 * ```ts
 * isEditingPart(document.querySelector('[data-formula-bar]')) // => true
 * ```
 */
export function isEditingPart(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('[data-formula-bar], [data-cell-editor]') !== null
  )
}
