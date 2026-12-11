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

// One test for each of the three windows
for (const width of WIDTHS) {
  test(`at ${String(width)}px a pager of one card is the whole row: the Licence's Previous and the home page's Next leave no empty half`, async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: width === PHONE.width ? PHONE : { width, height: 900 },
      hasTouch: width === PHONE.width,
    })
    const page = await context.newPage()
    const widthsOf = async (): Promise<{
      cards: number
      card: number
      row: number
    }> =>
      page.locator('nav[aria-label="Pagination"]').evaluate((pager) => {
        const cards = [...pager.querySelectorAll(':scope > a')]
        const padding = Number.parseFloat(getComputedStyle(pager).paddingLeft)
        return {
          cards: cards.length,
          card: Math.round(cards[0]?.getBoundingClientRect().width ?? 0),
          row: Math.round(pager.getBoundingClientRect().width - 2 * padding),
        }
      })

    // Act
    await page.goto('/licence')
    const licence = await widthsOf()
    await page.goto('/')
    const home = await widthsOf()
    await context.close()

    // Assert
    expect(licence.cards).toBe(1)
    expect(licence.card).toBe(licence.row)
    expect(home.cards).toBe(1)
    expect(home.card).toBe(home.row)
  })
}

test('every kind of page of pages/ but the Decisions index carries the pager, and Next from it leads to a page whose Previous leads back: an exhibition, a system, a decision, the indexes and the Atlas', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  const pages = [
    '/decisions/drawer-over-or-beside',
    '/atlas',
    '/atlas/a-z',
    '/variants',
    '/systems',
    '/systems/material-design',
    '/exhibitions',
    '/exhibitions/easing-twelve-curves',
  ]
  const faults: string[] = []

  // Act
  // Each page's Next, and the page it leads to, whose Previous must be the page we came from
  for (const address of pages) {
    await page.goto(address)
    const next = await pagerAddress(page, 'Next')
    // A page of the chain with no Next is a fault
    if (next === null) {
      faults.push(`${address} has no Next`)
      continue
    }
    await page.goto(next)
    const back = await pagerAddress(page, 'Previous')
    // The way back must be the page we left
    if (back !== address) {
      faults.push(
        `${address} leads to ${next}, whose Previous is ${String(back)}`,
      )
    }
  }

  // Assert
  expect(faults).toEqual([])
})

test('the "Page not found" page has no pager, since the page tree has no row for it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await page.goto('/this-page-does-not-exist')
  const pagers = await page.locator('nav[aria-label="Pagination"]').count()

  // Assert
  expect(pagers).toBe(0)
})

test('the title of a pager card is balanced, so that none ends on one word alone ("layer by" over "layer"), in the three engines', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })

  // Act
  await page.goto('/about')
  const wraps = await page
    .locator('nav[aria-label="Pagination"] a span.font-medium')
    .evaluateAll((titles) =>
      titles.map((title) => getComputedStyle(title).textWrap),
    )

  // Assert
  expect(wraps).toEqual(['balance', 'balance'])
})

// protects=the foot of /decisions offers nothing it does not already show (the reviews' pr554-wd-103, pr564-dr-104: its
// pager led back to the home page and repeated its one row); fails_when=the Decisions index has a pager, or the pages
// around it stop leading to it; no_claim=the pager of any other index, whose Next is its first row too
test('the Decisions index has no pager, and the home page’s Next and its decision’s Previous still lead to it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })

  // Act
  await page.goto('/decisions')
  const pagers = await page.locator('nav[aria-label="Pagination"]').count()
  await page.goto('/')
  const homeNext = await pagerAddress(page, 'Next')
  await page.goto('/decisions/drawer-over-or-beside')
  const decisionPrevious = await pagerAddress(page, 'Previous')

  // Assert
  expect(pagers).toBe(0)
  expect(homeNext).toBe('/decisions')
  expect(decisionPrevious).toBe('/decisions')
})

test('the decision pager uses its headline, and whole-width pages align the pager with the article column', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const wholeWidthPages = [
    '/',
    '/decisions/drawer-over-or-beside',
    '/decisions/contents-beside-or-sections-folded',
    '/atlas',
    '/systems',
    '/systems/primer',
    '/exhibitions',
    '/exhibitions/easing-twelve-curves',
  ]
  const misaligned: string[] = []

  // Act
  await page.goto('/atlas')
  const atlasPrevious = await pagerAddress(page, 'Previous')
  const atlasPreviousLabel = await page
    .locator('nav[aria-label="Pagination"] a span.font-medium')
    .first()
    .innerText()
  // Measure pager edges against the 1180px article column on every whole-width page
  for (const address of wholeWidthPages) {
    await page.goto(address)
    const boxes = await page.evaluate(() => {
      const article = document
        .querySelector('#blume-content > article')
        ?.getBoundingClientRect()
      const pager = document
        .querySelector('nav[aria-label="Pagination"]')
        ?.getBoundingClientRect()
      return article && pager
        ? {
            articleLeft: Math.round(article.left),
            articleRight: Math.round(article.right),
            pagerLeft: Math.round(pager.left),
            pagerRight: Math.round(pager.right),
          }
        : null
    })
    // Every whole-width page must align its pager with its article
    if (
      !boxes ||
      boxes.articleLeft !== boxes.pagerLeft ||
      boxes.articleRight !== boxes.pagerRight
    ) {
      misaligned.push(`${address}: ${JSON.stringify(boxes)}`)
    }
  }

  // Assert
  // The page before the Atlas in the tree is the last decision by title
  expect(atlasPrevious).toBe('/decisions/skeleton-or-spinner')
  expect(atlasPreviousLabel).toBe('A skeleton or a spinner?')
  expect(misaligned).toEqual([])
})
