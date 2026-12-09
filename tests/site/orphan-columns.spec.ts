import { expect, test } from '@playwright/test'

/** The windows the pages of the orphans specimen are read in: the stage's narrowest, a phone, a tablet and a laptop. */
const WINDOWS = [342, 390, 768, 1280] as const

/** How far the rule between two columns stands from the words on each side of it, in px, at one window. */
interface RuleRoom {
  /** The window's width. */
  readonly width: number
  /** The least room between the rule and the longest line of column 1. */
  readonly fromColumn1: number
  /** The least room between the rule and the start of the lines of column 2. */
  readonly fromColumn2: number
}

test('the rule between the two columns of every page of the orphans specimen stands 8 px or more from the words on each side, the stage too', async ({
  page,
}) => {
  // protects=the drawn rule parts the columns and never touches a word; fails_when=a narrow card closes the gap so that the rule stands 2 px from column 2's words (the finding of round 3, in the 342 px stage); no_claim=the height of a page or where it breaks
  // Arrange
  const rooms: RuleRoom[] = []

  // Act
  // Each window of the table
  for (const width of WINDOWS) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/specimens/orphan--columns')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const measured = await page.locator('.pages').evaluateAll((sheets) =>
      sheets.map((sheet) => {
        const [first, second] = [...sheet.querySelectorAll('.col')]
        const ruleLeft =
          (second?.getBoundingClientRect().left ?? 0) +
          Number.parseFloat(
            second === undefined
              ? '0'
              : getComputedStyle(second, '::before').left,
          )
        // The boxes of the words of a column, one for each line, read from its text
        const lineBoxes = (column: Element | undefined): DOMRect[] => {
          const boxes: DOMRect[] = []
          const walker = document.createTreeWalker(
            column ?? document.createElement('div'),
            NodeFilter.SHOW_TEXT,
          )
          // Each run of text of the column
          while (walker.nextNode()) {
            const range = document.createRange()
            range.selectNodeContents(walker.currentNode)
            boxes.push(
              ...[...range.getClientRects()].filter((box) => box.width > 0.5),
            )
          }
          return boxes
        }
        return {
          fromColumn1:
            ruleLeft - Math.max(...lineBoxes(first).map((box) => box.right)),
          fromColumn2:
            Math.min(...lineBoxes(second).map((box) => box.left)) - ruleLeft,
        }
      }),
    )
    rooms.push({
      width,
      fromColumn1: Math.min(...measured.map(({ fromColumn1 }) => fromColumn1)),
      fromColumn2: Math.min(...measured.map(({ fromColumn2 }) => fromColumn2)),
    })
  }

  // Assert
  expect(rooms.map(({ width }) => width)).toEqual([342, 390, 768, 1280])
  expect(
    Math.min(...rooms.map(({ fromColumn1 }) => fromColumn1)),
  ).toBeGreaterThanOrEqual(8)
  expect(
    Math.min(...rooms.map(({ fromColumn2 }) => fromColumn2)),
  ).toBeGreaterThanOrEqual(8)
})
