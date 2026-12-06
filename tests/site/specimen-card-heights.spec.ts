import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The windows a specimen holds in: the stage's own window on a phone (342), a phone (390), a tablet (768) and a laptop
 * (1280).
 */
const WINDOWS = [342, 390, 768, 1280]

/**
 * The most empty ground, in px, that a card may have between its last line and the padding at its foot. A card that a
 * grid stretches to its taller neighbour ends in an empty foot, which DESIGN.md's rule for a card grid forbids: "a card
 * beside a taller one is as tall as its own words". A line or two of a neighbour's longer note is no fault; a hundred px is.
 */
const LEAST_EMPTY_FOOT = 24

/**
 * The specimen pages that hold the rule: the three pages of the review of #235 (`pr235-mi-2`, `pr235-vl-1`, `pr235-wd-2`)
 * and the colour specimens of `colour-layout-specimens.spec.ts`, whose cards are all as tall as their words. The survey
 * that went with the fix found the same stretch in other static specimens; it is issue #303's.
 */
const PAGES: readonly string[] = [
  'color-gamut--triangles',
  'color-banding--dark-panel',
  'scroll-view--viewports',
  'color-alias--amber',
  'cmyk--ink-and-light',
  'color-token--accent',
  'color-harmonization--seeds',
  'color-harmony--rules',
  'color-ramp--steps',
  'color-role--schemes',
  'color-wheel--relationships',
  'complementary-colors--pairs',
]

/**
 * Opens a specimen page and waits until it runs and its faces are there: a box that the text sizes, read before that,
 * is read at the machine's own face.
 *
 * @param page - The browser's page.
 * @param id - The variant whose specimen page to open.
 */
async function openSpecimen(page: Page, id: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`/specimens/${id}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Lists the cards of the page that stand in a grid with more than {@link LEAST_EMPTY_FOOT} px of empty ground under
 * their last line.
 *
 * A card is a direct child of a grid that is drawn, has a border or a background of its own and holds a line or a
 * box. The empty ground is read from the lowest edge of what the card holds (a box that is in the flow or a line of
 * its text) to the foot of the card's padding, so that the padding a card is given on purpose is not counted.
 *
 * @param page - The page that has the specimen, or a page built by a test, open.
 * @returns One line for each card with an empty foot, naming the card and the px of ground; empty when none has one.
 */
async function cardsWithEmptyFoot(page: Page): Promise<string[]> {
  return page.evaluate((least) => {
    const hasGroundOfItsOwn = (style: CSSStyleDeclaration): boolean => {
      const paintsBackground =
        (style.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          style.backgroundColor !== 'transparent') ||
        style.backgroundImage !== 'none'
      const sides = ['Top', 'Right', 'Bottom', 'Left']
      const hasBorder = sides.some(
        (side) =>
          parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
          style.getPropertyValue(`border-${side}-style`) !== 'none',
      )
      return paintsBackground || hasBorder
    }
    const lowestEdgeOf = (card: Element): number => {
      let lowest = -Infinity
      // Each child of the card: a box in the flow, or a line of text
      for (const child of card.childNodes) {
        // Only an element has a box to read
        if (child instanceof Element) {
          const placed = getComputedStyle(child).position
          // A box that is not drawn, or is taken out of the flow, ends nothing
          if (
            child.getClientRects().length > 0 &&
            placed !== 'absolute' &&
            placed !== 'fixed'
          ) {
            lowest = Math.max(lowest, child.getBoundingClientRect().bottom)
          }
        } else if (/\S/u.test(child.textContent ?? '')) {
          const run = document.createRange()
          run.selectNodeContents(child)
          lowest = Math.max(lowest, run.getBoundingClientRect().bottom)
        }
      }
      return lowest
    }
    const nameOf = (card: Element): string => {
      const title = card.querySelector('h1, h2, h3, legend, figcaption')
      const words = (title ?? card).textContent.trim().slice(0, 40)
      return `${card.tagName.toLowerCase()}.${[...card.classList].join('.')} "${words}"`
    }
    const found: string[] = []
    // Each element that is a grid, and each child of it that is a card
    for (const grid of document.body.querySelectorAll('*')) {
      const kind = getComputedStyle(grid).display
      // Only a grid has cards that a row could stretch
      if (kind !== 'grid' && kind !== 'inline-grid') {
        continue
      }
      // Each direct child of the grid is a card to judge
      for (const card of grid.children) {
        const style = getComputedStyle(card)
        const lowest = lowestEdgeOf(card)
        // A box that is not drawn, has no ground of its own or holds nothing is no card
        if (
          card.getClientRects().length === 0 ||
          !hasGroundOfItsOwn(style) ||
          lowest === -Infinity
        ) {
          continue
        }
        const foot =
          card.getBoundingClientRect().bottom -
          parseFloat(style.borderBottomWidth) -
          parseFloat(style.paddingBottom)
        const empty = Math.round(foot - lowest)
        // A card with more than the least empty ground under its words is stretched
        if (empty > least) {
          found.push(`${nameOf(card)} ${empty}px`)
        }
      }
    }
    return found
  }, LEAST_EMPTY_FOOT)
}

/**
 * Reads the cards with an empty foot in each window, on arrival and with each choice of the page chosen in turn, so
 * that a card whose words change with the choice is judged in every state.
 *
 * @param page - The page that has the specimen open.
 * @returns The cards with an empty foot in each window, by the window's width; each line starts with the state.
 */
async function emptyFeetInEachWindow(
  page: Page,
): Promise<Record<number, string[]>> {
  const readings: Record<number, string[]> = {}
  // One window after the other, since each read sets the one window of the page
  for (const width of WINDOWS) {
    await page.setViewportSize({ width, height: 900 })
    const found = (await cardsWithEmptyFoot(page)).map(
      (card) => `on arrival: ${card}`,
    )
    const choices = page.locator('label:has(input[type="radio"])')
    // Each choice in turn: a click on its label chooses it
    for (let at = 0; at < (await choices.count()); at += 1) {
      const choice = choices.nth(at)
      const words = (await choice.innerText()).trim()
      await choice.click()
      found.push(
        ...(await cardsWithEmptyFoot(page)).map((card) => `${words}: ${card}`),
      )
    }
    readings[width] = found
  }
  return readings
}

// Each page in turn: its cards are read in the four windows, in every state
for (const id of PAGES) {
  // protects=no card of a specimen's grid is stretched to a taller neighbour and left with more than 24 px of empty ground under its last line, in the stage's window, a phone, a tablet and a laptop, in every state of the page's choice; fails_when=a grid keeps the default align-items: stretch and a short card stands beside a tall one (the "Fits" card of the scroll view, the diagram card of the gamut, the dark panel's card); no_claim=a card that its own style gives a height (a fixed panel holds its own words), the width of a card, which the colour specimens' row test reads
  test(`${id}: no card of a grid ends in more than 24 px of empty ground under its words in a 342, 390, 768 and 1280 px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)

    // Act
    const readings = await emptyFeetInEachWindow(page)

    // Assert
    expect(readings).toEqual({ 342: [], 390: [], 768: [], 1280: [] })
  })
}

// protects=the measure itself: it names a short card that a grid stretches beside a tall one (box and text alike) and names none once the grid lets each card be as tall as its words; fails_when=the measure reads the padding as empty ground, misses a card whose last child is a line of text, or reads nothing from a page it has not understood; no_claim=any specimen, which the tests above read
test('the card-height measure finds a card stretched beside a taller one and passes a grid whose cards are as tall as their words', async ({
  page,
}) => {
  // Arrange
  const gridOf = (alignItems: string): string => `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; width: 600px; align-items: ${alignItems}; font: 16px/24px sans-serif">
      <section class="short" style="border: 1px solid #888; padding: 16px">
        <p style="margin: 0">One line.</p>
      </section>
      <section class="tall" style="border: 1px solid #888; padding: 16px">
        <p style="margin: 0; height: 300px">Tall.</p>
      </section>
      <pre class="plain" style="margin: 0; border: 1px solid #888; padding: 16px; font: 16px/24px monospace">A line.</pre>
      <div class="tall" style="height: 300px"></div>
    </div>`

  // Act
  await page.setContent(gridOf('stretch'))
  const stretched = await cardsWithEmptyFoot(page)
  await page.setContent(gridOf('start'))
  const fitted = await cardsWithEmptyFoot(page)

  // Assert
  // The px of ground depend on the machine's own monospace face, so the cards are named without them
  expect(stretched.map((card) => card.replace(/ \d+px$/u, ''))).toEqual([
    'section.short "One line."',
    'pre.plain "A line."',
  ])
  expect(fitted).toEqual([])
})
