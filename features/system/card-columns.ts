/**
 * Each breakpoint of `system-page.css` (40, 48, 64 and 78rem): the most columns the grid offers there, and the width of
 * the list in pixels at that breakpoint (page width minus `--page-side` on both sides, capped at the body's 1180px).
 */
const BREAKPOINTS = [
  { most: 2, listWidthPx: 576 },
  { most: 3, listWidthPx: 704 },
  { most: 4, listWidthPx: 960 },
  { most: 5, listWidthPx: 1180 },
] as const

/** Gap between card columns (`--space-12`) and each card's own horizontal chrome (20px padding plus 1px border each side). */
const CARD_GAP_PX = 12
const CARD_CHROME_PX = 42

/** Width of one character of a monospace token heading at 17px (`--type-lead`), with margin for wide capitals. */
const MONO_CHAR_PX = 10.5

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
 * Caps a breakpoint's column limit when the cards carry a long unbroken identifier (such as Airbnb's
 * `FlexibleSwiftUIViewStyle`) that would be forced to wrap mid-word inside narrow columns.
 *
 * @param most - The breakpoint's column cap.
 * @param listWidthPx - The list's width in pixels at that breakpoint.
 * @param longestWord - Length in characters of the longest unbroken word in any card heading.
 * @returns The largest column count up to `most` whose inner width fits `longestWord`, at least 1.
 */
function widestFittingColumns(
  most: number,
  listWidthPx: number,
  longestWord: number,
): number {
  // Without a long unbroken word the breakpoint's full cap stands
  if (longestWord <= 0) {
    return most
  }
  const neededPx = longestWord * MONO_CHAR_PX
  // Step down until a card's inner width holds the longest identifier whole
  for (let columns = most; columns > 1; columns -= 1) {
    const innerWidth =
      (listWidthPx - (columns - 1) * CARD_GAP_PX) / columns - CARD_CHROME_PX
    // The first column count wide enough for the identifier sets the cap
    if (innerWidth >= neededPx) {
      return columns
    }
  }
  return 1
}

/**
 * Writes the inline style that gives a list of cards its columns at each width, as custom properties the page's style
 * sheet reads (`--cards-2` from 40rem to `--cards-5` from 78rem; below 40rem the cards stand in one column).
 *
 * `SystemPage.astro` calls it for the list of principles and the list of tokens, whose numbers differ from one system
 * to the next: a rule of `auto-fit` columns left one card alone on the last row (liquid-glass's five principles stood four
 * and one at 1280px), and narrow token cards broke long camelCase identifiers mid-word at 768px.
 *
 * @param cardCount - How many cards the list holds.
 * @param longestWord - Length of the longest unbroken identifier among the cards' headings; `0` when headings wrap at spaces.
 * @returns The `style` attribute's value.
 *
 * @example
 * ```ts
 * cardColumnsStyle(5) // => '--cards-2: 1; --cards-3: 3; --cards-4: 3; --cards-5: 5'
 * cardColumnsStyle(3, 24) // => '--cards-2: 1; --cards-3: 1; --cards-4: 3; --cards-5: 3'
 * ```
 */
export function cardColumnsStyle(cardCount: number, longestWord = 0): string {
  return BREAKPOINTS.map(({ most, listWidthPx }) => {
    const cap = widestFittingColumns(most, listWidthPx, longestWord)
    return `--cards-${most}: ${columnsFor(cardCount, cap)}`
  }).join('; ')
}
