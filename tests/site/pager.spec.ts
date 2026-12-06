import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// The previous and next page: its order is the page tree's, and its titles are read whole (DESIGN.md, "The pager").

/** A phone's window, the width at which two half-width cards left a title 105px. */
const PHONE = { width: 390, height: 844 }

/** The widths the titles are read at. */
const WIDTHS = [390, 768, 1280] as const

/**
 * Reads the address the pager's link of one direction leads to.
 *
 * @param page - A page of the built site.
 * @param direction - Which link of the pager.
 * @returns The link's address, or `null` where the pager has no such link.
 */
async function pagerAddress(
  page: Page,
  direction: 'Previous' | 'Next',
): Promise<string | null> {
  const link = page
    .getByRole('navigation', { name: 'Pagination' })
    .getByRole('link', { name: new RegExp(`^${direction}`, 'u') })
  // A pager with one card has no link the other way
  if ((await link.count()) === 0) {
    return null
  }
  return link.getAttribute('href')
}

test('Next from Principles walks For agents, the Changelog and the Licence, in the order the page tree lists About, and the Licence ends the walk', async ({
  page,
}) => {
  // Arrange
  const visited: string[] = []
  let address: string | null = '/about'

  // Act
  // Each step opens the page the pager's Next leads to, until a page has none
  while (address !== null && visited.length < 8) {
    visited.push(address)
    await page.goto(address)
    address = await pagerAddress(page, 'Next')
  }

  // Assert
  expect(visited).toEqual(['/about', '/agents', '/changelog', '/licence'])
})

test('Previous leads back through the same pages: Licence to the Changelog, For agents and Principles', async ({
  page,
}) => {
  // Arrange
  const visited: string[] = []
  let address: string | null = '/licence'

  // Act
  while (address !== null && visited.length < 3) {
    visited.push(address)
    await page.goto(address)
    address = await pagerAddress(page, 'Previous')
  }

  // Assert
  expect(visited).toEqual(['/licence', '/changelog', '/agents'])
  expect(address).toBe('/about')
})

test('the sections follow one another as the tree lists them: Systems before Galleries, and the last exhibition before Principles', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await page.goto('/galleries')
  const beforeGalleries = await pagerAddress(page, 'Previous')
  await page.goto('/about')
  const beforePrinciples = await pagerAddress(page, 'Previous')

  // Assert
  expect(beforeGalleries).toMatch(/^\/systems\//u)
  expect(beforePrinciples).toMatch(/^\/exhibitions\//u)
})

// One test for each of the three windows
for (const width of WIDTHS) {
  test(`at ${width}px no title of the pager is cut in an ellipsis or broken inside a word`, async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: width === PHONE.width ? PHONE : { width, height: 900 },
      hasTouch: width === PHONE.width,
    })
    const page = await context.newPage()
    const pages = [
      '/atlas/styles/aurora-ui',
      '/atlas/patterns/anti-pattern',
      '/atlas/color/color-wheel',
      '/atlas/accessibility/accessibility-tree',
      '/exhibitions/five-ways-to-wait',
      '/exhibitions/easing-twelve-curves',
      '/galleries',
    ]
    const faults: string[] = []

    // Act
    // Each page's pager is read: the lines of every word of each title, and whether the title is cut
    for (const address of pages) {
      await page.goto(address)
      const titles = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'nav[aria-label="Pagination"] a span.font-medium',
          ),
        ].map((title) => {
          const text = title.firstChild
          const brokenWords: string[] = []
          // A title is one text node
          if (text instanceof Text) {
            // Each word is a range, which has more than one line where the word broke inside itself
            for (const word of text.data.matchAll(/[^\s-]+/gu)) {
              const range = document.createRange()
              range.setStart(text, word.index)
              range.setEnd(text, word.index + word[0].length)
              const lines = new Set(
                [...range.getClientRects()].map((box) => Math.round(box.top)),
              )
              // A word on more than one line is broken
              if (lines.size > 1) {
                brokenWords.push(word[0])
              }
            }
          }
          return {
            words: title.textContent,
            brokenWords,
            isCut:
              title.scrollWidth > title.clientWidth ||
              getComputedStyle(title).textOverflow === 'ellipsis',
          }
        }),
      )
      // Each title of the pager
      for (const { words, brokenWords, isCut } of titles) {
        // A broken word is a fault
        if (brokenWords.length > 0) {
          faults.push(`${address}: "${words}" breaks ${brokenWords.join(', ')}`)
        }
        // A cut title is a fault
        if (isCut) {
          faults.push(`${address}: "${words}" is cut`)
        }
      }
    }
    await context.close()

    // Assert
    expect(faults).toEqual([])
  })
}

test('on a phone the two cards of the pager stand one above the other, each the whole row, and the card of a pager that has one is the whole row too', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true })
  const page = await context.newPage()
  const cardsOf = async (): Promise<{
    count: number
    sharesLeft: boolean
    sharesWidth: boolean
    isStacked: boolean
    width: number
  }> =>
    page.locator('nav[aria-label="Pagination"] > a').evaluateAll((cards) => {
      const boxes = cards.map((card) => card.getBoundingClientRect())
      const lefts = new Set(boxes.map((box) => Math.round(box.left)))
      const widths = new Set(boxes.map((box) => Math.round(box.width)))
      const tops = boxes.map((box) => Math.round(box.top))
      return {
        count: boxes.length,
        sharesLeft: lefts.size === 1,
        sharesWidth: widths.size === 1,
        // Each card starts below the one before it
        isStacked: tops.every(
          (top, index) => index === 0 || top > (tops[index - 1] ?? 0),
        ),
        width: Math.round(boxes[0]?.width ?? 0),
      }
    })

  // Act
  await page.goto('/atlas/color/color-wheel')
  const both = await cardsOf()
  // The Licence is the last page: it has a Previous and no Next
  await page.goto('/licence')
  const only = await cardsOf()
  await context.close()

  // Assert
  expect(both).toEqual({
    count: 2,
    sharesLeft: true,
    sharesWidth: true,
    isStacked: true,
    width: 342,
  })
  expect(only.count).toBe(1)
  expect(only.width).toBe(342)
})
