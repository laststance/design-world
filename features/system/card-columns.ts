/** The most columns the cards of a system page can have, from each width the page's style sheet steps at (in rem: 40, 48, 64 and 78). */
const MOST_COLUMNS = [2, 3, 4, 5] as const

/**
 * Finds the count of columns a set of equal cards stands in when a window has room for at most `most` of them.
 *
 * A count that divides the number of cards gives rows of equal cards (four cards: two by two). A number that no count up
 * to `most` divides (five cards where four fit) gets the largest count that leaves at least two cards in its last row
 * (three and two), and one column where there is none: a card never stands alone on the last row, which is "four and
 * one" at 1280px for five cards.
 *
 * @param cardCount - How many cards the set holds.
 * @param most - The most columns the window has room for.
 * @returns The count of columns; 1 when the cards are better stacked.
 *
 * @example
 * ```ts
 * columnsFor(4, 3) // => 2: two by two, where three columns would leave one card alone
 * columnsFor(5, 4) // => 3: three and two, where four columns would leave one card alone
 * columnsFor(5, 2) // => 1: two columns would leave one card alone, and a column is the only even way
 * ```
 */
export function columnsFor(cardCount: number, most: number): number {
  const counts = Array.from({ length: most }, (_, index) => most - index)
  const divisor = counts.find(
    (columns) => columns > 1 && cardCount % columns === 0,
  )
  // A count that divides the cards makes rows of equal cards
  if (divisor !== undefined) {
    return divisor
  }
  // No count divides them: the largest that leaves two cards or more in the last row, or a column
  return counts.find((columns) => columns > 1 && cardCount % columns !== 1) ?? 1
}

/**
 * Writes the inline style that gives a list of cards its columns at each width, as custom properties the page's style
 * sheet reads (`--cards-2` from 40rem to `--cards-5` from 78rem; below 40rem the cards stand in one column).
 *
 * `SystemPage.astro` calls it for the list of principles and the list of tokens, whose numbers differ from one system
 * to the next: a rule of `auto-fit` columns left one card alone on the last row (liquid-glass's five principles stood four
 * and one at 1280px).
 *
 * @param cardCount - How many cards the list holds.
 * @returns The `style` attribute's value.
 *
 * @example
 * ```ts
 * cardColumnsStyle(5) // => '--cards-2: 1; --cards-3: 3; --cards-4: 3; --cards-5: 5'
 * ```
 */
export function cardColumnsStyle(cardCount: number): string {
  return MOST_COLUMNS.map(
    (most) => `--cards-${most}: ${columnsFor(cardCount, most)}`,
  ).join('; ')
}
