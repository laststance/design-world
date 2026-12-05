import type { Box, ColumnBox } from './board-model.ts'

/**
 * Reads an element's rectangle.
 *
 * @param element - The element.
 * @returns Its edges, in the units of `getBoundingClientRect`.
 */
function boxOf(element: Element): Box {
  const { left, top, right, bottom } = element.getBoundingClientRect()
  return { left, top, right, bottom }
}

/**
 * Reads the rectangles of the board's columns and of their cards from the page, to work out the drop target of a pointer. A column that the
 * board has scrolled partly out of sight counts only for the part in sight: a pointer over the page's rail beside the
 * board is over no column.
 *
 * The pointer drag calls it on every pointer move and every frame of a scroll.
 *
 * @param root - The scroller that holds the columns.
 * @param heldCardId - The card in hand, which does not count among its column's cards.
 * @returns One box for each column, in page order.
 *
 * @example
 * ```ts
 * readColumnBoxes(boardElement, 'outline')[0]?.columnId // => 'todo'
 * ```
 */
export function readColumnBoxes(
  root: HTMLElement,
  heldCardId: string,
): ColumnBox[] {
  const visible = boxOf(root)
  return Array.from(
    root.querySelectorAll<HTMLElement>('[data-column-id]'),
    (column) => {
      const box = boxOf(column)
      return {
        ...box,
        left: Math.max(box.left, visible.left),
        right: Math.min(box.right, visible.right),
        columnId: column.dataset.columnId ?? '',
        cards: Array.from(
          column.querySelectorAll<HTMLElement>('[data-card-id]'),
        )
          .filter((card) => card.dataset.cardId !== heldCardId)
          .map(boxOf),
      }
    },
  )
}

/**
 * Gives a card the focus: a card that changed column is a new element, and the reader's place must stay with it.
 *
 * The board calls it right after each render that moved a card.
 *
 * @param root - The element that holds the cards, or `null` before the board is on the page.
 * @param cardId - The card, or `null` when nothing asked for focus.
 *
 * @example
 * ```ts
 * focusCard(boardElement, 'outline')
 * ```
 */
export function focusCard(
  root: HTMLElement | null,
  cardId: string | null,
): void {
  // Nothing asked for focus, or the board is not on the page yet
  if (root === null || cardId === null) {
    return
  }
  root.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`)?.focus()
}
